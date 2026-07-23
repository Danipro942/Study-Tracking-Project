type Module = {
    id: string
    title: string
    goalMinutes: number
    totalTime: number
}

type Props = {
    modules: Module[]
    totalCompleted: number
    totalGoal: number
}

export default function CircularProgress({ modules, totalCompleted, totalGoal }: Props) {
    const size = 180
    const strokeWidth = 14
    const radius = (size - strokeWidth) / 2
    const circumference = 2 * Math.PI * radius
    const cx = size / 2
    const cy = size / 2

    const totalPct = totalGoal > 0 ? Math.min(1, totalCompleted / totalGoal) : 0

    // Colors alternating between blue and purple shades
    const colors = ['#4f8eff', '#a259ff', '#7b6fff', '#38c8ff', '#c084fc']

    // Build arc segments
    let cumulativeAngle = -90 // start from top
    const segments = modules.map((m, i) => {
        const modulePct = totalGoal > 0 ? m.goalMinutes / totalGoal : 0
        const filledPct = m.goalMinutes > 0 ? Math.min(1, m.totalTime / m.goalMinutes) : 0
        const arcLength = circumference * modulePct
        const filledLength = arcLength * filledPct
        const gapLength = circumference - arcLength

        // Offset: rotate each segment
        const offset = circumference - (cumulativeAngle + 90) / 360 * circumference
        const startAngle = cumulativeAngle
        cumulativeAngle += modulePct * 360

        return {
            color: colors[i % colors.length],
            arcLength,
            filledLength,
            gapLength,
            startAngle,
            filledPct,
            modulePct,
            offset: circumference * (1 - (startAngle + 90) / 360),
        }
    })

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ position: 'relative', width: size, height: size }}>
                <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
                    {/* Background track */}
                    <circle
                        cx={cx} cy={cy} r={radius}
                        fill="none"
                        stroke="rgba(255,255,255,0.05)"
                        strokeWidth={strokeWidth}
                    />

                    {/* Segments */}
                    {(() => {
                        let dashOffset = 0
                        return segments.map((seg, i) => {
                            const segCircum = circumference
                            const segArc = seg.arcLength - 2 // small gap between segments
                            const filledArc = segArc * seg.filledPct
                            const currentOffset = circumference - dashOffset

                            dashOffset += seg.arcLength

                            return (
                                <g key={i}>
                                    {/* Track per segment */}
                                    <circle
                                        cx={cx} cy={cy} r={radius}
                                        fill="none"
                                        stroke={`${seg.color}22`}
                                        strokeWidth={strokeWidth}
                                        strokeDasharray={`${segArc} ${segCircum - segArc}`}
                                        strokeDashoffset={currentOffset}
                                        strokeLinecap="round"
                                    />
                                    {/* Fill per segment */}
                                    <circle
                                        cx={cx} cy={cy} r={radius}
                                        fill="none"
                                        stroke={seg.color}
                                        strokeWidth={strokeWidth}
                                        strokeDasharray={`${filledArc} ${segCircum - filledArc}`}
                                        strokeDashoffset={currentOffset}
                                        strokeLinecap="round"
                                        style={{ transition: 'stroke-dasharray 1s ease', filter: `drop-shadow(0 0 6px ${seg.color}88)` }}
                                    />
                                </g>
                            )
                        })
                    })()}
                </svg>

                {/* Center text */}
                <div style={{
                    position: 'absolute', inset: 0,
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    gap: '0.1rem'
                }}>
                    <span style={{
                        fontSize: '1.6rem', fontWeight: 700,
                        fontFamily: "'DM Sans', sans-serif",
                        background: 'linear-gradient(135deg, #4f8eff, #a259ff)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
                    }}>
                        {Math.round(totalPct * 100)}%
                    </span>
                    <span style={{
                        fontSize: '0.65rem', color: 'rgba(207,207,207,0.4)',
                        fontFamily: "'DM Sans', sans-serif",
                        letterSpacing: '0.06em', textTransform: 'uppercase'
                    }}>
                        {totalCompleted.toFixed(1)}m / {totalGoal}m
                    </span>
                </div>
            </div>
        </div>
    )
}