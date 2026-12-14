// Jest has no native player. Keep the view accessible and support Expo's listener cleanup.
module.exports = {
  useVideoPlayer: () => ({ addListener: () => ({ remove() {} }) }),
  VideoView: 'VideoView',
};
