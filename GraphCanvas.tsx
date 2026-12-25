
import React, { useRef, useEffect } from 'react';
import * as d3 from 'd3';
import type { GraphData, WalletNode } from './types';
import { COLORS } from './constants';

interface GraphCanvasProps {
  data: GraphData;
  onNodeClick: (node: WalletNode) => void;
}

const GraphCanvas: React.FC<GraphCanvasProps> = ({ data, onNodeClick }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fitRef = useRef(d3.zoomIdentity);
  const nodesRef = useRef<(WalletNode & d3.SimulationNodeDatum)[]>([]);
  const offsetRef = useRef<number>(0);

  // Handle Resize and High DPI
  const setupCanvas = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;

    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(dpr, dpr);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    setupCanvas();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = container.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    // Separate drawing state from the dashboard and the scan payload.
    // D3 replaces endpoint IDs with objects. Keep the graph sent for scans immutable.
    const links = data.links.map(link => ({ ...link }));
    const nodes = data.nodes.map(node => ({ ...node }));
    nodesRef.current = nodes;
    const connected = new Set(links.flatMap(link => [link.source, link.target]));
    const attraction = (node: any) => connected.has(node.id) ? 0.05 : 0.16;
    const simulation = d3.forceSimulation(nodesRef.current)
      .force('link', d3.forceLink(links as any).id((d: any) => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-600))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => 35))
      .force('x', d3.forceX(width / 2).strength(attraction))
      .force('y', d3.forceY(height / 2).strength(attraction));

    const drawArrow = (c: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, radius: number) => {
      const angle = Math.atan2(toY - fromY, toX - fromX);
      const headlen = 10;
      const adjustedToX = toX - (radius + 2) * Math.cos(angle);
      const adjustedToY = toY - (radius + 2) * Math.sin(angle);

      c.beginPath();
      c.moveTo(adjustedToX, adjustedToY);
      c.lineTo(adjustedToX - headlen * Math.cos(angle - Math.PI / 6), adjustedToY - headlen * Math.sin(angle - Math.PI / 6));
      c.lineTo(adjustedToX - headlen * Math.cos(angle + Math.PI / 6), adjustedToY - headlen * Math.sin(angle + Math.PI / 6));
      c.closePath();
      c.fill();
    };

    const render = () => {
      // CRITICAL FIX: Clear the entire canvas every frame to prevent smudging
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();

      ctx.save();
      // Fit disconnected nodes and their labels before applying the user's zoom.
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const points = simulation.nodes();
      const xs = points.map(node => node.x ?? 0);
      const ys = points.map(node => node.y ?? 0);
      const left = Math.min(...xs) - 50;
      const top = Math.min(...ys) - 50;
      const spanX = Math.max(...xs) + 50 - left;
      const spanY = Math.max(...ys) + 50 - top;
      const scale = Math.min(1.35, width / spanX, height / spanY);
      const fit = d3.zoomIdentity.translate(width / 2, height / 2)
        .scale(scale).translate(-left - spanX / 2, -top - spanY / 2);
      fitRef.current = fit;
      const zoom = d3.zoomTransform(canvas);
      ctx.translate(zoom.x, zoom.y);
      ctx.scale(zoom.k, zoom.k);
      ctx.translate(fit.x, fit.y);
      ctx.scale(fit.k, fit.k);

      const compact = width < 620 || height < 460;
      const displayScale = Math.max(0.01, scale * zoom.k);
      const markerScale = Math.max(1, Math.min(2.65, 0.76 / displayScale));
      const radiusOf = (score: number) => (12 + score / 12) * markerScale;

      // Draw Edges
      offsetRef.current = (offsetRef.current + 0.1) % 20;
      links.forEach((link: any) => {
        const isDangerous = link.source.suspicionScore > 60 || link.target.suspicionScore > 60;
        ctx.beginPath();
        ctx.moveTo(link.source.x, link.source.y);
        ctx.lineTo(link.target.x, link.target.y);
        ctx.strokeStyle = isDangerous ? 'rgba(129, 140, 248, 0.72)' : 'rgba(148, 163, 220, 0.5)';
        ctx.lineWidth = (isDangerous ? 2 : 1.5) * markerScale;
        ctx.setLineDash([6 * markerScale, 4 * markerScale]);
        ctx.lineDashOffset = -offsetRef.current;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = isDangerous ? 'rgba(99, 102, 241, 0.6)' : 'rgba(255, 255, 255, 0.1)';
        drawArrow(ctx, link.source.x, link.source.y, link.target.x, link.target.y, radiusOf(link.target.suspicionScore));
      });

      // Draw Nodes
      nodes.forEach((node: any) => {
        const color = node.type === 'illicit' ? COLORS.illicit :
                      node.type === 'mule' ? COLORS.mule : COLORS.clean;

        const radius = radiusOf(node.suspicionScore);

        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);

        // Node styling
        ctx.fillStyle = color;
        if (node.type === 'illicit') {
          ctx.shadowBlur = 20;
          ctx.shadowColor = color;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fill();

        // Border ring
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (compact) {
          ctx.fillStyle = '#020617';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `bold ${13 * markerScale}px Space Grotesk`;
          ctx.fillText(node.label.replace('WALLET_', ''), node.x, node.y);
          return;
        }
        // ID Labels
        ctx.fillStyle = 'white';
        ctx.font = `bold ${radius > 15 ? '12px' : '10px'} Space Grotesk`;
        ctx.textAlign = 'center';
        ctx.fillText(node.label, node.x, node.y + radius + 15);

        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '8px Space Grotesk';
        ctx.fillText(node.wallet_score.toFixed(1), node.x, node.y + radius + 25);
      });

      ctx.restore();
    };

    simulation.on('tick', render);

    const zoom = d3.zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.1, 5])
      .on('zoom', render);

    d3.select(canvas).call(zoom as any);

    // The detail panel changes the available space without a window resize.
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setupCanvas();
      simulation
        .force('center', d3.forceCenter(width / 2, height / 2))
        .force('x', d3.forceX(width / 2).strength(attraction))
        .force('y', d3.forceY(height / 2).strength(attraction))
        .alpha(Math.max(simulation.alpha(), 0.15)).restart();
    });
    observer.observe(container);
    return () => {
      simulation.stop();
      observer.disconnect();
      d3.select(canvas).on('.zoom', null);
    };
  }, [data]);

  const handleCanvasClick = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const point = d3.zoomTransform(canvas).invert([e.clientX - rect.left, e.clientY - rect.top]);
    const [x, y] = fitRef.current.invert(point);

    const scale = fitRef.current.k * d3.zoomTransform(canvas).k;
    const clickedNode = d3.least(nodesRef.current, node =>
      Math.hypot((node.x ?? 0) - x, (node.y ?? 0) - y));
    if (clickedNode) {
      const dx = (clickedNode.x ?? 0) - x;
      const dy = (clickedNode.y ?? 0) - y;
      if (Math.hypot(dx, dy) < Math.max(24, 17 / scale)) onNodeClick(clickedNode);
    }
  };

  return (
    <div ref={containerRef} className="w-full h-full relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none opacity-[0.10]"
           style={{ backgroundImage: 'linear-gradient(#6366f1 1px, transparent 1px), linear-gradient(90deg, #6366f1 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
      <canvas
        ref={canvasRef}
        aria-label="Wallet transfers. Numbers identify wallets. Select a node to inspect it."
        className="w-full h-full block touch-none cursor-pointer"
        onClick={handleCanvasClick}
      />
    </div>
  );
};

export default GraphCanvas;
