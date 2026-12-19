import { expect } from 'chai'
import { planBatchLabelAnswers, planLabelAnswer } from './label-cascade.js'

let labels = [
  { id: 10, dependency_id: 9004 },
  { id: 11, dependency_id: 9004 },
  { id: 12, dependency_id: 9004 },
  { id: 9004, dependency_id: null },
]
let conflictMap = {
  10: [11, 12],
  11: [10, 12],
  12: [10, 11],
}

describe('planBatchLabelAnswers', () => {
  it('marks only the parent when the parent is No', () => {
    expect(
      planBatchLabelAnswers({
        labels,
        conflictMap,
        requests: [{ label_id: 9004, answer: 0 }],
      }),
    ).to.deep.equal([{ label_id: 9004, answer: 0 }])
  })

  it('skips children when the parent is No in the same request', () => {
    expect(
      planBatchLabelAnswers({
        labels,
        conflictMap,
        requests: [
          { label_id: 9004, answer: 0 },
          { label_id: 10, answer: 1 },
        ],
      }),
    ).to.deep.equal([{ label_id: 9004, answer: 0 }])
  })

  it('marks a child Yes with parent Yes and conflicting siblings No', () => {
    let planned = planBatchLabelAnswers({
      labels,
      conflictMap,
      requests: [{ label_id: 10, answer: 1 }],
    })
    expect(
      Object.fromEntries(planned.map(x => [x.label_id, x.answer])),
    ).to.deep.equal({
      10: 1,
      9004: 1,
      11: 0,
      12: 0,
    })
  })

  it('marks only the parent when the parent is Yes', () => {
    expect(
      planBatchLabelAnswers({
        labels,
        conflictMap,
        requests: [{ label_id: 9004, answer: 1 }],
      }),
    ).to.deep.equal([{ label_id: 9004, answer: 1 }])
  })

  it('rejects labels outside the project', () => {
    expect(() =>
      planBatchLabelAnswers({
        labels,
        conflictMap,
        requests: [{ label_id: 999, answer: 1 }],
      }),
    ).to.throw('label not found')
  })

  it('marks the full ancestor chain Yes for a nested child Yes', () => {
    let planned = planBatchLabelAnswers({
      labels: [
        { id: 1, dependency_id: null },
        { id: 2, dependency_id: 1 },
        { id: 3, dependency_id: 2 },
      ],
      conflictMap: {},
      requests: [{ label_id: 3, answer: 1 }],
    })
    expect(
      Object.fromEntries(planned.map(x => [x.label_id, x.answer])),
    ).to.deep.equal({ 1: 1, 2: 1, 3: 1 })
  })

  it('marks an ancestor conflict No when a child Yes cascades up', () => {
    let planned = planBatchLabelAnswers({
      labels: [
        { id: 1, dependency_id: null },
        { id: 2, dependency_id: null },
        { id: 3, dependency_id: 1 },
      ],
      conflictMap: { 1: [2], 2: [1] },
      requests: [{ label_id: 3, answer: 1 }],
    })
    expect(
      Object.fromEntries(planned.map(x => [x.label_id, x.answer])),
    ).to.deep.equal({ 1: 1, 2: 0, 3: 1 })
  })

  it('skips a child request whose parent was forced No by a conflict', () => {
    let planned = planBatchLabelAnswers({
      labels: [
        { id: 1, dependency_id: null },
        { id: 2, dependency_id: null },
        { id: 3, dependency_id: 2 },
      ],
      conflictMap: { 1: [2], 2: [1] },
      requests: [
        { label_id: 1, answer: 1 },
        { label_id: 3, answer: 1 },
      ],
    })
    expect(
      Object.fromEntries(planned.map(x => [x.label_id, x.answer])),
    ).to.deep.equal({ 1: 1, 2: 0 })
  })

  it('does not cascade a No answer up to its parent', () => {
    let planned = planLabelAnswer({
      labels,
      conflictMap,
      label_id: 10,
      answer: 0,
    })
    expect(planned).to.deep.equal([{ label_id: 10, answer: 0 }])
  })
})
