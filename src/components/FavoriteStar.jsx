export default function FavoriteStar({ filled = false, size = 22 }) {
  return (
    <svg
      className={`favorite-star${filled ? ' favorite-star--filled' : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m12 2.75 2.86 5.8 6.4.93-4.63 4.51 1.1 6.38L12 17.36l-5.73 3.01 1.1-6.38L2.74 9.48l6.4-.93L12 2.75Z" />
    </svg>
  )
}
