import { memo } from "preact/compat"

// A small, deterministic woodcut. Keep the ridgelines and forest in the same
// place when the search field changes or the theme switches.
export const Landscape = memo(function Landscape() {
  let seed = 320
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const round = Math.round

  function ridge(heights: number[], opacity: number, trees = 0) {
    let outline = ""
    let shade = ""
    let forest = ""
    let jitter = 0
    for (let x = 0; x < 480; x++) {
      const i = Math.floor(x / 30)
      jitter = jitter * 0.82 + (random() - 0.5) * 3
      const y = round(heights[i] + ((heights[i + 1] - heights[i]) * (x % 30)) / 30 + jitter)
      outline += x === 0 ? "M0 " + y : " " + x + " " + y
      const depth = round(random() * (5 + 12 * Math.abs(Math.sin(x * 0.053))) + 3)
      if (x % 2 === 0) shade += "M" + x + " " + y + "l-" + round(depth * 0.8) + " " + depth
      if (trees && y < 120 && random() < 0.39) {
        const h = round(((0.15 + random() ** 3) * trees * (120 - y)) / 38)
        forest += "M" + x + " " + (y + 2) + "v-" + h
        for (let k = 2; k < h; k += 2) {
          const w = round(k * (0.06 + random() * 0.13))
          forest += "M" + (x - w) + " " + (y - h + k + 2) + "l" + w + " -3 " + w + " 3"
        }
      }
    }
    return (
      <g>
        <path d={outline + " L480 145H0Z"} fill="var(--light)" />
        <path d={outline + " L480 145H0Z"} fill="currentColor" opacity={opacity * 0.54} />
        <path
          d={outline}
          stroke="currentColor"
          opacity={opacity * 1.8}
          strokeWidth=".9"
          fill="none"
        />
        <path d={shade} stroke="currentColor" opacity={opacity} strokeWidth=".7" />
        <path
          d={forest}
          stroke="currentColor"
          opacity={opacity * 1.6}
          fill="none"
          strokeWidth="1.1"
        />
      </g>
    )
  }

  return (
    <svg class="landscape" viewBox="0 0 480 146" aria-hidden="true">
      <circle cx="308" cy="55" r="35" fill="var(--sun)" />
      <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <path d="M203 36q5 0 8 4 2-6 9-8M233 50q4 0 6 3 3-5 7-5M182 55q4-1 7 2 2-4 6-5" />
      </g>
      {ridge([109, 94, 100, 86, 77, 90, 63, 74, 67, 49, 66, 73, 58, 71, 49, 59, 73], 0.19)}
      {ridge([114, 100, 81, 89, 66, 80, 89, 99, 89, 79, 86, 72, 64, 43, 60, 76, 83], 0.32)}
      {ridge([96, 81, 94, 91, 85, 93, 104, 115, 103, 101, 96, 84, 90, 78, 68, 81, 70], 0.46, 9)}
      <path d="M0 111H480V146H0Z" fill="var(--light)" />
      <path
        d={Array.from(
          { length: 105 },
          () =>
            "M" +
            round(80 + random() * 340) +
            " " +
            round(112 + random() * 34) +
            "h" +
            round(random() * 65),
        ).join("")}
        stroke="currentColor"
        opacity=".32"
        strokeWidth=".75"
      />
      {ridge(
        [87, 85, 89, 98, 100, 107, 115, 121, 142, 161, 131, 122, 112, 101, 92, 87, 72],
        0.65,
        27,
      )}
      {ridge(
        [93, 94, 102, 119, 121, 135, 154, 161, 169, 170, 164, 138, 127, 119, 109, 94, 95],
        0.89,
        52,
      )}
    </svg>
  )
})
