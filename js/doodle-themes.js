(function() {
  'use strict';

  var darkSources = new Map([
    ['community-doodle', 'community-doodle-dark'],
    ['research-story-languages', 'research-story-languages-dark'],
    ['research-story-perspectives', 'research-story-perspectives-dark'],
    ['research-addition-translation', 'research-addition-translation-dark'],
    ['research-addition-speech', 'research-addition-speech-dark'],
    ['research-addition-generation', 'research-addition-generation-dark'],
    ['research-addition-story-roles', 'research-addition-story-roles-dark'],
    ['research-addition-agents', 'research-addition-agents-dark'],
    ['research-addition-cooperation', 'research-addition-cooperation-dark'],
    ['research-gap-chat-v2', 'research-gap-chat-dark'],
    ['research-gap-translation-v2', 'research-gap-translation-dark'],
    ['research-gap-voice-v2', 'research-gap-voice-dark'],
    ['research-gap-images-v2', 'research-gap-images-dark'],
    ['research-gap-story-v2', 'research-gap-story-dark'],
    ['research-gap-agents-v2', 'research-gap-agents-dark'],
    ['research-closing-camera', 'research-closing-camera-dark']
  ]);

  window.initializeDoodleThemes = function(root) {
    var dark = document.body.classList.contains('dark-theme');
    root.querySelectorAll('.community-doodle, .research-margin image').forEach(function(image) {
      var attribute = image.localName === 'image' ? 'href' : 'src';
      var lightSource = image.dataset.lightSource || image.getAttribute(attribute);
      var match = lightSource && lightSource.match(/^images\/([^/]+)\.png$/);
      var darkSource = match && darkSources.get(match[1]);
      if (!darkSource) return;
      image.dataset.lightSource = lightSource;
      var source = dark ? 'images/' + darkSource + '.webp' : lightSource;
      if (image.getAttribute(attribute) !== source) image.setAttribute(attribute, source);
    });
  };

  function initialize() {
    window.initializeDoodleThemes(document);
    new MutationObserver(function() {
      window.initializeDoodleThemes(document);
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize);
  else initialize();
})();
