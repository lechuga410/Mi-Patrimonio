// Los oficios del usuario, representados como muñequitos animados que viven en la
// barra superior, junto al reloj de arenas. Son decorativos (aria-hidden).

function AlmacenCharacter() {
  return (
    <svg className="crew-svg" viewBox="0 0 120 110" role="img" aria-hidden="true">
      <ellipse className="crew-shadow" cx="60" cy="105" rx="26" ry="3.4" />
      <g className="crew-walker">
        <g className="crew-leg crew-leg-back"><rect x="52" y="66" width="7" height="36" rx="3.5" /></g>
        <g className="crew-leg crew-leg-front"><rect x="62" y="66" width="7" height="36" rx="3.5" /></g>
        <rect className="crew-torso" x="46" y="36" width="28" height="33" rx="9" />
        {/* costal textil apoyado en el hombro izquierdo */}
        <g className="crew-sack">
          <rect x="24" y="8" width="40" height="26" rx="8" className="sack-body" transform="rotate(-12 44 21)" />
          <path d="M30 14 q7 8 0 16" className="sack-seam" />
          <path d="M40 12 q6 9 0 18" className="sack-seam" />
        </g>
        <path className="crew-arm crew-arm-sack" d="M52 44 L40 30" />
        <path className="crew-arm crew-arm-free" d="M68 46 L76 60" />
        <circle className="crew-head" cx="61" cy="26" r="9.2" />
        <path className="crew-hair" d="M51.8 24.5 a9.2 9.2 0 0 1 18.4 0 z" />
        <circle className="crew-eye" cx="58" cy="26" r="1.2" />
        <circle className="crew-eye" cx="64" cy="26" r="1.2" />
      </g>
      <g className="crew-dust">
        <circle cx="34" cy="100" r="2.6" />
        <circle cx="26" cy="102" r="1.8" />
        <circle cx="18" cy="101" r="1.2" />
      </g>
    </svg>
  )
}

function TraderCharacter() {
  const candles = [
    { x: 24, height: 13, y: 30, delay: '0s' },
    { x: 32, height: 19, y: 24, delay: '0.4s' },
    { x: 40, height: 10, y: 33, delay: '0.8s' },
    { x: 72, height: 15, y: 28, delay: '0.2s' },
    { x: 80, height: 21, y: 22, delay: '0.6s' },
    { x: 88, height: 12, y: 31, delay: '1s' },
  ]
  return (
    <svg className="crew-svg" viewBox="0 0 120 110" role="img" aria-hidden="true">
      <ellipse className="crew-shadow" cx="58" cy="105" rx="34" ry="3.4" />
      {/* pantallas al fondo */}
      <g className="trader-screen">
        <rect className="screen-body" x="16" y="22" width="32" height="24" rx="3" />
        {candles.slice(0, 3).map((candle) => (
          <rect key={candle.x} className="screen-candle" x={candle.x} y={candle.y} width="4" height={candle.height} rx="1" style={{ animationDelay: candle.delay }} />
        ))}
        <path className="screen-line" d="M18 41 L26 35 L34 39 L46 29" />
      </g>
      <g className="trader-screen trader-screen-mid">
        <rect className="screen-body" x="51" y="16" width="20" height="15" rx="2.5" />
        <path className="screen-spark" d="M53 28 L58 22 L63 26 L69 19" />
      </g>
      <g className="trader-screen">
        <rect className="screen-body" x="72" y="22" width="32" height="24" rx="3" />
        {candles.slice(3).map((candle) => (
          <rect key={candle.x} className="screen-candle" x={candle.x} y={candle.y} width="4" height={candle.height} rx="1" style={{ animationDelay: candle.delay }} />
        ))}
        <path className="screen-line" d="M74 39 L84 31 L92 37 L102 27" />
      </g>
      {/* persona sentada: el escritorio va DELANTE para que quede detrás de la mesa */}
      <rect className="trader-chair-back" x="44" y="50" width="5" height="26" rx="2.5" />
      <g className="trader-person">
        <circle className="crew-head" cx="58" cy="52" r="8.4" />
        <path className="crew-hair" d="M49.6 50.5 a8.4 8.4 0 0 1 16.8 0 z" />
        <rect className="crew-torso" x="49" y="60" width="18" height="22" rx="7" />
        <path className="trader-arm" d="M64 66 L76 74" />
        <circle className="trader-hand" cx="77" cy="75" r="3" />
      </g>
      <rect className="trader-desk" x="16" y="78" width="90" height="6" rx="3" />
      <rect className="trader-leg" x="24" y="84" width="5" height="19" />
      <rect className="trader-leg" x="93" y="84" width="5" height="19" />
      <rect className="trader-chair" x="46" y="80" width="20" height="4" rx="2" />
    </svg>
  )
}

function ProgrammerCharacter() {
  return (
    <svg className="crew-svg" viewBox="0 0 120 110" role="img" aria-hidden="true">
      <ellipse className="crew-shadow" cx="58" cy="105" rx="30" ry="3.4" />
      <g className="dev-person">
        <circle className="crew-head" cx="50" cy="30" r="8.4" />
        <path className="crew-hair" d="M41.6 28.5 a8.4 8.4 0 0 1 16.8 0 z" />
        <rect className="crew-torso" x="41" y="38" width="20" height="22" rx="7" />
        <path className="dev-arm dev-arm-left" d="M47 54 L44 68" />
        <path className="dev-arm dev-arm-right" d="M57 54 L60 68" />
      </g>
      {/* el portátil va DELANTE: la persona queda detrás tecleando */}
      <g className="dev-laptop">
        <rect className="laptop-screen" x="36" y="46" width="44" height="28" rx="3" />
        <g className="dev-code">
          <rect className="code-line" x="40" y="51" width="22" height="2.6" rx="1.3" style={{ animationDelay: '0s' }} />
          <rect className="code-line" x="40" y="57" width="30" height="2.6" rx="1.3" style={{ animationDelay: '0.7s' }} />
          <rect className="code-line" x="40" y="63" width="16" height="2.6" rx="1.3" style={{ animationDelay: '1.4s' }} />
          <rect className="code-cursor" x="59" y="62" width="2" height="4" />
        </g>
        <rect className="laptop-base" x="30" y="74" width="56" height="5" rx="2.5" />
      </g>
      <circle className="dev-hand dev-hand-left" cx="44" cy="73" r="3" />
      <circle className="dev-hand dev-hand-right" cx="60" cy="73" r="3" />
      <g className="dev-spark">
        <circle cx="20" cy="28" r="1.8" />
        <circle cx="28" cy="18" r="1.2" />
        <circle cx="16" cy="40" r="1.4" />
      </g>
    </svg>
  )
}

function AiCharacter() {
  const nodes = [
    { x: 48, y: 22 }, { x: 64, y: 14 }, { x: 80, y: 26 },
    { x: 55, y: 35 }, { x: 76, y: 39 }, { x: 90, y: 17 },
  ]
  const links = [
    [0, 1], [1, 2], [0, 3], [1, 3], [1, 4], [2, 4], [2, 5], [3, 4],
  ]
  return (
    <svg className="crew-svg" viewBox="0 0 120 110" role="img" aria-hidden="true">
      <ellipse className="crew-shadow" cx="58" cy="105" rx="28" ry="3.4" />
      {/* red neuronal flotante */}
      <g className="ai-brain">
        <circle className="ai-halo" cx="68" cy="26" r="22" />
        {links.map(([from, to], index) => (
          <line
            key={`${from}-${to}`}
            className="ai-link"
            x1={nodes[from].x}
            y1={nodes[from].y}
            x2={nodes[to].x}
            y2={nodes[to].y}
            style={{ animationDelay: `${index * 0.32}s` }}
          />
        ))}
        {nodes.map((node, index) => (
          <circle key={`${node.x}-${node.y}`} className="ai-node" cx={node.x} cy={node.y} r={index === 1 ? 3.2 : 2.3} style={{ animationDelay: `${index * 0.4}s` }} />
        ))}
      </g>
      <g className="ai-person">
        <circle className="crew-head" cx="52" cy="46" r="8.4" />
        <path className="crew-hair" d="M43.6 44.5 a8.4 8.4 0 0 1 16.8 0 z" />
        <rect className="crew-torso" x="42" y="54" width="20" height="24" rx="8" />
        <path className="ai-arm" d="M60 60 L74 50" />
        <circle className="ai-hand" cx="75" cy="49" r="3.2" />
      </g>
      {/* la mesa va DELANTE de la persona */}
      <rect className="trader-desk" x="30" y="78" width="66" height="5" rx="2.5" />
      <g className="ai-rings">
        <circle className="ai-ring" cx="62" cy="30" r="12" />
        <circle className="ai-ring ai-ring-late" cx="62" cy="30" r="12" />
      </g>
    </svg>
  )
}

const CREW = [
  { id: 'almacen', caption: 'Almacén textil', short: 'Almacén', art: <AlmacenCharacter /> },
  { id: 'trader', caption: 'Trading', short: 'Trading', art: <TraderCharacter /> },
  { id: 'dev', caption: 'Programación', short: 'Dev', art: <ProgrammerCharacter /> },
  { id: 'ia', caption: 'Inteligencia artificial', short: 'IA', art: <AiCharacter /> },
]

export function ProfessionCrew({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'crew crew-compact' : 'crew'} aria-hidden="true">
      <span className="crew-ambient" />
      {CREW.map((member) => (
        <figure className="crew-figure" key={member.id} data-crew={member.id}>
          <span className="crew-art">{member.art}</span>
          <span className="crew-shelf" />
          <figcaption className="crew-caption">{compact ? member.short : member.caption}</figcaption>
        </figure>
      ))}
    </div>
  )
}
