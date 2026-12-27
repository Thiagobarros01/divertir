export const totalFrames = 10

export function frameInfo(rolls, index) {
  const first = rolls[0]
  const second = rolls[1]
  const third = rolls[2]
  if (first === undefined) return { done: false, reset: true }
  if (index < totalFrames - 1) {
    return { done: first === 10 || second !== undefined, reset: false }
  }
  if (second === undefined) return { done: false, reset: first === 10 }
  if (first !== 10 && first + second < 10) return { done: true, reset: false }
  return { done: third !== undefined, reset: (first !== 10 || second === 10) }
}

export function scores(frames) {
  let sum = 0
  return frames.map((rolls, index) => {
    if (!frameInfo(rolls, index).done) return null
    const [first, second] = rolls
    if (index === totalFrames - 1) {
      sum += rolls.reduce((a, b) => a + b, 0)
      return sum
    }
    const next = frames.slice(index + 1).flat()
    if (first === 10 && next.length < 2) return null
    if (first !== 10 && first + second === 10 && next.length < 1) return null
    sum += first === 10 ? 10 + next[0] + next[1] :
      first + second === 10 ? 10 + next[0] : first + second
    return sum
  })
}

export function marks(rolls, index) {
  return rolls.map((pins, slot) => {
    const [first, second] = rolls
    if (slot === 1 && first < 10 && first + pins === 10) return '/'
    if (slot === 2 && index === totalFrames - 1 && first === 10 && second < 10 && second + pins === 10) return '/'
    if (pins === 10) return 'X'
    return pins || '–'
  }).join(' ')
}

