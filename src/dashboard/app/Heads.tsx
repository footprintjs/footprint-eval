import { cut } from '../cut.js';
import type { PageData } from '../data.js';
import { barHeight, gap, nameLetters, type Layout } from '../layout.js';
import type { Slot } from '../map.js';

interface Props {
  readonly data: PageData;
  readonly slots: readonly Slot[];
  readonly layout: Layout;
  readonly open: number;
}

/** What stands above the tiles: the name of every column, a bar for every version, and the name of the version. */
export function Heads({ data: { columns, versions }, slots, layout: { x, slot: width, barsAt, stacked }, open }: Props) {
  const isOne = versions.length === 1;
  const across = width * versions.length;
  return (
    <g aria-hidden="true">
      {!isOne && columns.map((name, column) => (
        <g key={name}>
          <text className="column" x={x(column * versions.length)} y={14}>{cut(name, Math.floor((across + gap - 4) / 7))}<title>{name}</title></text>
          <line className="base" x1={x(column * versions.length)} x2={x(column * versions.length) + across - 3} y1={barsAt} y2={barsAt} />
        </g>
      ))}
      {slots.map(({ column, version, bad, cannotTell }, at) => {
        const name = isOne ? columns[column]! : versions[version]!.name;
        const [red, gray] = [(bad / 100) * barHeight, (cannotTell / 100) * barHeight];
        const middle = x(at) + (width - 3) / 2;
        return (
          <g key={at} className={at === open ? 'open' : undefined}>
            <title>{`${isOne ? '' : `${name}, `}${columns[column]!}: ${String(bad)} % bad, ${String(cannotTell)} % cannot tell`}</title>
            <rect className="room" x={x(at)} y={barsAt - barHeight} width={width - 3} height={barHeight} />
            <rect className="bad" x={x(at)} y={barsAt - red} width={width - 3} height={red} />
            <rect className="open" x={x(at)} y={barsAt - red - gray} width={width - 3} height={gray} />
            <text className="percent" x={middle} y={barsAt - red - gray - 4} textAnchor="middle">{bad === 0 && cannotTell > 0 ? '?' : bad}</text>
            <text className="name" transform={`translate(${String(middle + 4)} ${String(barsAt + 13)}) rotate(${stacked ? '-90' : '-37'})`} textAnchor="end">{cut(name, nameLetters)}</text>
          </g>
        );
      })}
    </g>
  );
}
