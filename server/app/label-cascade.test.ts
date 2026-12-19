import { expect } from 'chai'
import { planBatchLabelAnswers } from './label-cascade.js'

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
})
