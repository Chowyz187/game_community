const { Server } = require('socket.io');

let io = null;

exports.init = (server) => {
  io = new Server(server, {
    maxHttpBufferSize: 10 * 1024,
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      if (!origin) return callback(null, true);

      let originHost;
      try {
        originHost = new URL(origin).host;
      } catch {
        return callback(null, false);
      }

      callback(null, originHost === request.headers.host);
    }
  });

  io.on('connection', (socket) => {
    socket.on('watch', (target) => {
      if (target === 'list') {
        socket.join('list');
      } else if (typeof target === 'string' && /^[a-f0-9]{24}$/i.test(target)) {
        socket.join(`post:${target}`);
      }
    });
  });

  return io;
};

exports.changed = (postId) => {
  if (!io || !postId) return;
  const id = postId.toString();
  io.to(['list', `post:${id}`]).emit('forum:changed');
};

exports.listChanged = () => {
  if (io) io.to('list').emit('forum:changed');
};
