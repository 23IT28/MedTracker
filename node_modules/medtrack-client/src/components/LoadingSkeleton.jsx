export default function LoadingSkeleton({ count = 3 }) {
  return (
    <div className="grid cards-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card skeleton" />
      ))}
    </div>
  )
}
