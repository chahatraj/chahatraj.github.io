/* Human narrative marginalia; preserve character proportions while extending
   the quiet connecting passages through the document, ending before Stills. */
document.addEventListener('DOMContentLoaded', function () {
  var trails = document.querySelectorAll('.research-margin');
  var ns = 'http://www.w3.org/2000/svg';
  var queued = false;
  var stories = [
    { src: 'images/research-story-languages.png', width: 733, height: 2146, breaks: [0, 750, 1510, 2146] },
    { src: 'images/research-story-perspectives.png', width: 724, height: 2172, breaks: [0, 1560, 2172] }
  ];
  // Interleave every round of artwork, then give every passage equal space.
  var additions = [
    [
      ['images/research-addition-translation.png', 'images/research-addition-speech.png'],
      ['images/research-addition-generation.png']
    ],
    [
      ['images/research-addition-story-roles.png', 'images/research-addition-agents.png', 'images/research-addition-cooperation.png']
    ]
  ];
  function element(tag, attributes) {
    var node = document.createElementNS(ns, tag);
    Object.keys(attributes).forEach(function (key) { node.setAttribute(key, attributes[key]); });
    return node;
  }
  // Human–LLM vignettes occupy selected connecting passages only.
  // Original scene coordinates and sizes are unchanged.
  var gapScenes = [
    ['chat', null, 'translation', null, 'voice'],
    ['images', 'story', null, 'agents']
  ];
  function addGapScene(svg, connector, width, from, to, side, index) {
    var scene = gapScenes[side][index];
    if (!scene || to - from < 160) return;
    var size = Math.min(126, width * .7, to - from - 40);
    var onRight = (index + side) % 2 === 1;
    var x = onRight ? width - size : 0;
    var y = from + (to - from - size) / 2;
    // Let the thread disappear behind the vignette rather than cross its face.
    var maskId = 'gap-scene-clearance-'+side+'-'+index;
    var mask = element('mask', {id:maskId, maskUnits:'userSpaceOnUse', x:0, y:from, width:width, height:to-from});
    mask.appendChild(element('rect', {x:0, y:from, width:width, height:to-from, fill:'white'}));
    mask.appendChild(element('rect', {x:x, y:y+size*.07, width:size, height:size*.86, fill:'black'}));
    svg.querySelector('defs').appendChild(mask);
    connector.setAttribute('mask', 'url(#'+maskId+')');
    svg.appendChild(element('image', {
      href:'images/research-gap-'+scene+'-v2.png', x:x, y:y, width:size, height:size,
      preserveAspectRatio:'xMidYMid meet', opacity:side ? '.75' : '.35',
      filter:'url(#'+(scene === 'chat' ? 'gap-light-ink-' : 'cooperation-ink-')+side+')',
      'data-research-gap-scene':scene
    }));
  }
  function build(trail, height, width, side, cameraCenter) {
    var signature = Math.round(height) + ':' + Math.round(width) + ':' + Math.round(cameraCenter || 0);
    if (trail.dataset.shape === signature) return;
    trail.dataset.shape = signature;
    trail.replaceChildren();
    var story = stories[side];
    var scale = width / story.width;
    var count = story.breaks.length - 1;
    var blocks = [];
    for (var i = 0; i < count; i++) {
      var cropHeight = story.breaks[i+1] - story.breaks[i];
      blocks.push({ top:story.breaks[i], cropHeight:cropHeight, height:cropHeight*scale });
      (additions[side][i] || []).forEach(function (source) {
        blocks.push({ source:source, height:width*2 });
      });
    }
    var artHeight = blocks.reduce(function (total, block) { return total + block.height; }, 0);
    // A single, small closing scene on the right leads into the photo section.
    // Reserve its space inside the existing boundary, never alongside Stills.
    var closingSize = side === 1 ? Math.min(100, width * .56) : 0;
    var closingSpace = closingSize ? closingSize + 30 : 0;
    var gap = Math.max(0, (height - artHeight - closingSpace) / (blocks.length - 1));
    var svg = element('svg', { viewBox: '0 0 '+width+' '+height, width:'100%', height:'100%', overflow:'visible', 'aria-hidden':'true' });
    svg.style.overflow = 'visible';
    var defs = element('defs', {});
    var ink = element('filter', {id:'translation-ink-'+side, 'color-interpolation-filters':'sRGB'});
    // Refined sources can have a light preview backing. Render only their dark
    // pen lines as alpha so it works on both backgrounds without a rectangle.
    ink.appendChild(element('feColorMatrix', {type:'matrix', values:'0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -.27638 -.92976 -.09386 0 1'}));
    ink.appendChild(element('feComposite', {in2:'SourceAlpha', operator:'in'}));
    defs.appendChild(ink);
    var cooperationInk = ink.cloneNode(true);
    cooperationInk.setAttribute('id', 'cooperation-ink-'+side);
    cooperationInk.firstElementChild.setAttribute('values', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -.82914 -2.78928 -.28158 0 3');
    defs.appendChild(cooperationInk);
    // The label-free chat edit has light pen lines on a black preview backing;
    // extract those lines as alpha. Other edits use dark ink extraction above.
    var lightInk = ink.cloneNode(true);
    lightInk.setAttribute('id', 'gap-light-ink-'+side);
    lightInk.firstElementChild.setAttribute('values', '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .6378 2.1456 .2166 0 -.06');
    defs.appendChild(lightInk);
    svg.appendChild(defs);
    var y = 0;
    blocks.forEach(function (block, index) {
      if (block.source) {
        var extra = element('image', {href:block.source, x:0, y:y, width:width, height:block.height, preserveAspectRatio:'xMidYMid meet', 'data-research-addition':'true'});
        if (/translation/.test(block.source)) extra.setAttribute('filter','url(#translation-ink-'+side+')');
        if (/cooperation/.test(block.source)) extra.setAttribute('filter','url(#cooperation-ink-'+side+')');
        extra.setAttribute('opacity',side ? '.85' : '.6');
        if (/speech/.test(block.source)) extra.setAttribute('opacity', '.4');
        if (/story-roles/.test(block.source)) extra.setAttribute('opacity', '.65');
        svg.appendChild(extra);
      } else {
        var slice = element('svg', {x:0, y:y, width:width, height:block.height, viewBox:'0 '+block.top+' '+story.width+' '+block.cropHeight, overflow:'hidden'});
        slice.appendChild(element('image', {href:story.src, width:story.width, height:story.height}));
        svg.appendChild(slice);
      }
      y += block.height;
      if (index < blocks.length - 1) {
        var x = width * (side ? .6 : .48);
        var from = y + 8;
        var to = y + gap - 8;
        if (to > from) {
          var connector = element('path', {
            d:'M'+x+' '+from+' C'+(width*.1)+' '+(from+(to-from)*.3)+' '+(width*.92)+' '+(from+(to-from)*.65)+' '+(width*.52)+' '+to,
            fill:'none', stroke:'currentColor', opacity:'.35', 'stroke-width':1.1, 'stroke-dasharray':'2 8', 'stroke-linecap':'round'
          });
          svg.appendChild(connector);
          addGapScene(svg, connector, width, from, to, side, index);
        }
        y += gap;
      }
    });
    if (closingSize) {
      var cameraSize = Math.min(125, width * .78);
      var closingX = (width - cameraSize) / 2;
      var closingY = cameraCenter - cameraSize / 2;
      svg.appendChild(element('path', {
        d:'M'+(width*.52)+' '+(y+2)+' Q'+(width*.38)+' '+(y+18)+' '+(width*.5)+' '+closingY,
        fill:'none', stroke:'currentColor', opacity:'.3', 'stroke-width':1.1,
        'stroke-dasharray':'2 8', 'stroke-linecap':'round'
      }));
      svg.appendChild(element('image', {
        href:'images/research-closing-camera.png', x:closingX, y:closingY,
        width:cameraSize, height:cameraSize, preserveAspectRatio:'xMidYMid meet',
        opacity:'.75', 'data-research-closing':'true'
      }));
    }
    trail.appendChild(svg);
    if (window.initializeDoodleThemes) window.initializeDoodleThemes(trail);
  }
  function layout() {
    queued = false;
    var about = document.querySelector('.hero-wrap');
    var stills = document.getElementById('stills');
    if (!about || !stills) return;
    var a = about.getBoundingClientRect();
    var stillsTop = stills.getBoundingClientRect().top + window.scrollY;
    var stillsHeading = stills.querySelector('h1, h2, h3');
    var gutter = window.innerWidth / 2;
    document.querySelectorAll('.hero-wrap > .d-flex, .continuous-section:not(#stills) .container').forEach(function (node) {
      var box = node.getBoundingClientRect();
      if (box.width) gutter = Math.min(gutter, box.left, window.innerWidth-box.right);
    });
    var width = Math.min(180, gutter - 24);
    trails.forEach(function (trail, side) {
      var start = a.top + window.scrollY + a.height * (side ? .9 : .58);
      var height = Math.max(0, stillsTop - start);
      var cameraCenter = height - Math.min(100, width * .56) / 2;
      if (side === 1 && stillsHeading) {
        var headingBox = stillsHeading.getBoundingClientRect();
        cameraCenter = headingBox.top + window.scrollY + headingBox.height / 2 - start;
      }
      trail.hidden = window.innerWidth < 1200 || width < 95 || height < 900;
      if (trail.hidden) return;
      trail.style.top = start+'px';
      trail.style.height = height+'px';
      trail.style.width = width+'px';
      /* Hug the reading margin with a 12px safety gap, not the viewport edge. */
      trail.style.setProperty('--gutter-offset', Math.max(12, gutter-width-12)+'px');
      build(trail, height, width, side, cameraCenter);
    });
  }
  function schedule() { if (!queued) { queued=true; requestAnimationFrame(layout); } }
  window.addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(document.getElementById('colorlib-page'));
  document.fonts.ready.then(schedule);
  layout();
});
