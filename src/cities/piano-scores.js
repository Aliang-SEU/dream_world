// All six melodies fit a single octave of white keys. Each row contains one
// bar of scale degrees (1 = C4, 8 = C5), with [degree, beats] for held notes.
// The second column is an independent left hand, only for demonstration.
// Blank beats in that part are intentional. No recording is required.
const scale = [60, 62, 64, 65, 67, 69, 71, 72]

function score(id, title, credit, tempo, level, bars) {
  const notes = [], accompaniment = []
  let start = 0
  for (const [melody, left] of bars) {
    for (const [offset, midi, beats] of left) {
      accompaniment.push({at:start + offset, midi, beats})
    }
    for (const event of melody) {
      const [degree, beats] = Array.isArray(event) ? event : [event, 1]
      notes.push({midi:scale[degree - 1], beats})
      start += beats
    }
  }
  return {id, title, credit, tempo, level, notes, accompaniment}
}

// Broken fifths, inversions and cadences. Keep the bass below the melody.
const tonic = [[0,48,2], [2,55,1.5]]
const dominant = [[0,55,1.5], [2,59,1.5]]
const answer = [[0,53,1.5], [2,52,1.5]]
const resolve = [[0,55,1.5], [2,48,2]]
const close = [[0,48,3.5], [1,55,2.5]]
const star = [
  [[1,1,5,5], tonic],
  [[6,6,[5,2]], [[0,53,1.75], [2,52,1.75]]],
  [[4,4,3,3], answer],
  [[2,2,[1,2]], resolve]
]
const echo = [
  [[5,5,4,4], [[0,48,1.75], [2,53,1.75]]],
  [[3,3,[2,2]], [[0,52,1.75], [2,55,1.75]]]
]
const bell = [[5,.5],[6,.5],[5,.5],[4,.5],3,1]
const joy = [
  [[3,3,4,5], [[0,48,2], [2,55,1.75]]],
  [[5,4,3,2], [[0,55,1.75], [2,52,1], [3,55,.75]]],
  [[1,1,2,3], [[0,53,1.75], [2,50,.75], [3,52,.75]]]
]

export const scores = [
  score('qiantang', '钱塘夜曲', '人间漫游 · 原创短句', 82, '入门', [
    [[1,3,5,6], [[0,48,3], [1.5,55,1], [3,53,.75]]],
    [[5,3,[2,2]], [[0,52,1.5], [2,55,2], [2.5,59,1.5]]]
  ]),
  score('twinkle', '小星星', '法国传统曲调 · 公版', 100, '入门', [
    ...star, ...echo, ...echo, ...star
  ]),
  score('tigers', '两只老虎', '法国民歌《雅克兄弟》曲调 · 公版', 110, '入门', [
    [[1,2,3,1], tonic],
    [[1,2,3,1], [[0,52,1.5], [2,48,2]]],
    [[3,4,[5,2]], [[0,48,1], [1,53,.75], [2,52,1.5]]],
    [[3,4,[5,2]], [[0,52,1], [1,50,.75], [2,55,1.5]]],
    [bell, [[0,55,1.75], [2,48,1.75]]],
    [bell, [[0,59,1.75], [2,52,1.75]]],
    [[1,5,[1,2]], [[0,48,1], [1,55,1], [2,52,1.75]]],
    [[1,5,[1,2]], [[0,53,1], [1,55,1], [2,48,2]]]
  ]),
  score('ode-to-joy', '欢乐颂', '贝多芬《第九交响曲》主题 · 公版', 96, '进阶', [
    ...joy,
    [[[3,1.5],[2,.5],[2,2]], dominant],
    ...joy,
    [[[2,1.5],[1,.5],[1,2]], resolve]
  ]),
  // Three-beat phrases. A high answer returns to the opening figure.
  score('west-lake', '西湖晚棹', '人间漫游 · 原创', 86, '进阶', [
    [[3,[5,.5],[6,.5],5], [[0,48,2.5], [1.5,55,1]]],
    [[[2,2],3], [[0,55,2.5], [2,59,.75]]],
    [[1,3,[5,.5],[6,.5]], [[0,48,2], [2,52,1]]],
    [[[6,3]], [[0,53,2.75], [1,57,1.75]]],
    [[8,[6,.5],[5,.5],3], [[0,57,2.5], [1.5,52,1]]],
    [[5,[3,1.5],[2,.5]], [[0,52,2], [2,55,1]]],
    [[1,[2,.5],[3,.5],2], [[0,53,1], [1,50,1], [2,55,1]]],
    [[[1,3]], [[0,48,3], [1,55,2]]]
  ]),
  score('jiangnan', '江南听雨', '人间漫游 · 原创', 92, '进阶', [
    [[[6,.5],[5,.5],6,[3,1.5],[2,.5]], [[0,57,1.5], [1.5,52,1], [3,48,.75]]],
    [[3,[1,.5],[2,.5],[3,2]], tonic],
    [[[5,.5],[6,.5],8,6,[5,.5],[3,.5]], [[0,53,2.5], [1,57,1], [3,52,.75]]],
    [[2,3,[2,2]], dominant],
    [[[6,.5],[5,.5],6,[8,1.5],[6,.5]], [[0,57,1.5], [1.5,52,1], [3,48,.75]]],
    [[5,[3,.5],[2,.5],1,3], [[0,52,1.5], [2,48,1.5]]],
    [[[2,.5],[3,.5],5,[6,.5],[5,.5],2], [[0,50,1.5], [1.5,57,1], [3,55,.75]]],
    [[[3,1.5],[2,.5],[1,2]], close]
  ])
]
