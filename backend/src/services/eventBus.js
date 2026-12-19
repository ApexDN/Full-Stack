import { EventEmitter } from 'node:events';

/**
 * Decoupled in-process event bus.
 * Dulan's modules emit domain events here; Dewmith's Socket.IO layer subscribes
 * later and forwards them to the relevant rooms. This keeps our code independent
 * of the socket server implementation.
 */
export const eventBus = new EventEmitter();
eventBus.setMaxListeners(0);

export const emitDomain = (event, payload) => {
  eventBus.emit(event, payload);
  eventBus.emit('notification.new', payload);
};
