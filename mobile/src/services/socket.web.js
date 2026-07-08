// Stub web — Socket.IO n'est pas disponible dans le navigateur pour cette app
export const io = () => ({
  on: () => {},
  off: () => {},
  emit: () => {},
  connect: () => {},
  disconnect: () => {},
  connected: false,
});
