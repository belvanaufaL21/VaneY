import { memo, type SVGProps } from 'react';
import { ICONS } from '@/assets/sprites/icons';

interface SpriteProps extends Omit<SVGProps<SVGSVGElement>, 'fill'> {
  grid: string[];
  palette?: Record<string, string>;
  size?: number | string;
  title?: string;
}

/**
 * Renders a character grid as crisp SVG pixels. Horizontal runs of the same color are merged
 * into one <rect> to keep the DOM small. '.' is transparent; '#' uses currentColor.
 */
export const PixelSprite = memo(function PixelSprite({ grid, palette = {}, size = 24, title, ...rest }: SpriteProps) {
  const h = grid.length;
  const w = Math.max(...grid.map((r) => r.length));
  const rects: JSX.Element[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x]!;
      if (ch === '.' || ch === ' ') { x++; continue; }
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = ch === '#' ? 'currentColor' : palette[ch] ?? 'currentColor';
      rects.push(<rect key={`${y}-${x}`} x={x} y={y} width={end - x} height={1} fill={fill} />);
      x = end;
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={typeof size === 'number' ? (size * w) / Math.max(w, h) : size}
      height={typeof size === 'number' ? (size * h) / Math.max(w, h) : size}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {rects}
    </svg>
  );
});

export function PixelIcon({ name, size = 20, className, title }: { name: string; size?: number; className?: string; title?: string }) {
  const grid = ICONS[name] ?? ICONS.dots!;
  return <PixelSprite grid={grid} size={size} className={className} title={title} />;
}
