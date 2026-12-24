// Jest has no native player. Keep the view accessible and support playback + listener controls.
module.exports = {
  useVideoPlayer: (_source, setup) => {
    const listeners = new Map();
    const player = {
      muted: true,
      loop: false,
      audioMixingMode: 'mixWithOthers',
      playing: false,
      play: jest.fn(() => {
        player.playing = true;
      }),
      pause: jest.fn(() => {
        player.playing = false;
      }),
      replay: jest.fn(() => {
        player.playing = true;
      }),
      addListener: jest.fn((event, cb) => {
        listeners.set(event, cb);
        return {
          remove() {
            listeners.delete(event);
          },
        };
      }),
    };
    if (typeof setup === 'function') setup(player);
    return player;
  },
  VideoView: 'VideoView',
};
