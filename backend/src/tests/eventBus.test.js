import { eventBus, emitDomain } from '../services/eventBus.js';

describe('Domain event bus (no DB)', () => {
  it('emits the domain event and a notification.new event', () => {
    const domain = [];
    const notify = [];
    const onDomain = (p) => domain.push(p);
    const onNotify = (p) => notify.push(p);
    eventBus.on('cue.updated', onDomain);
    eventBus.on('notification.new', onNotify);

    const payload = { eventId: 'evt1', action: 'created' };
    emitDomain('cue.updated', payload);

    expect(domain).toEqual([payload]);
    expect(notify).toEqual([payload]);

    eventBus.off('cue.updated', onDomain);
    eventBus.off('notification.new', onNotify);
  });
});
