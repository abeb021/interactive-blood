export function ChapterProgressRing({
  completed,
  total,
  size = 16,
}: {
  completed: number;
  total: number;
  size?: number;
}) {
  const percent = total > 0 ? Math.min(1, completed / total) : 0;
  const strokeWidth = 1.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent);
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="chapter-progress-ring"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(241, 239, 232, 0.16)"
        strokeWidth={strokeWidth}
      />
      {percent > 0 && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ink)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="chapter-progress-ring-fill"
        />
      )}
    </svg>
  );
}
