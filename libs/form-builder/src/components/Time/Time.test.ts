import { Time } from './Time'

vi.mock('@formio/js', () => ({
  Components: {
    components: {
      time: class {
        static schema() {
          return { type: 'time' }
        }
      },
    },
  },
}))

describe('Time Component', () => {
  it('adds the time component to the basic group of the builder', () => {
    expect(Time.builderInfo).toMatchObject({ group: 'basic', schema: { type: 'time' }, title: 'Time' })
  })
})
