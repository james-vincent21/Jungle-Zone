// Server-side helpers to push realtime events through the Socket.IO server
// started in /server.js. They are safe no-ops when Socket.IO is not running
// (e.g. `next dev` without the custom server, or serverless hosting).

const getIO = () => globalThis.__junglezoneIO || null;

const safe = (fn) => {
  try {
    fn(getIO());
  } catch (error) {
    console.error("[realtime] emit failed:", error?.message);
  }
};

/** Send a toast-style notification to one user (all their open tabs). */
export const notifyUser = (userId, { title, message = "", link = "", type = "info", conversationId = "" }) =>
  safe((io) => io?.to(`user:${String(userId)}`).emit("notification", { title, message, link, type, conversationId, at: Date.now() }));

/** Tell admins the pending-approval count changed; optional notification text. */
export const notifyAdminsPending = (notification = null) =>
  safe((io) => {
    if (!io) return;
    io.to("role:admin").emit("pending:update", { at: Date.now() });
    if (notification) io.to("role:admin").emit("notification", { type: "info", ...notification, at: Date.now() });
  });

/** Generic data-changed signal for a user (e.g. requests list should refresh). */
export const signalUser = (userId, event, payload = {}) =>
  safe((io) => io?.to(`user:${String(userId)}`).emit(event, payload));
