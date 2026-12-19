export default function CircularProgress({
  totalCompleted,
  totalGoal
}: {
  totalCompleted: number
  totalGoal: number
}) {
  const pct = totalGoal ? Math.min(100, Math.round((totalCompleted / totalGoal) * 100)) : 0
  return (
    <div
      className="goalRing"
      style={{
        background:
          'conic-gradient(#684bff, #964aff ' + pct / 2 + '%, #4386ff ' + pct + '%,#25252a 0)'
      }}
    >
      <div>
        <strong>{pct}%</strong>
        <span>
          {Math.floor(totalCompleted)} / {totalGoal} min
        </span>
      </div>
    </div>
  )
}
