import {
  clamp01,
  lerpValue,
  easeKeyframe,
  hexToRgb,
  rgba,
  mixHex,
  triangle01,
  posterizeTime,
  smoothNoise,
  randomBetween,
  randomInt,
  randomChoice,
  randomColor,
} from "./lib/math.js";
import {
  ByteWriter,
  gifPalette,
  writeGifFrame,
  zipStored,
} from "./lib/encoders.js";
import {
  presetLabels,
  extraWarpSeeds,
  extraWarpPalettes,
  readableImpulseSeeds,
  electricPresetSeeds,
  retroFormatSeeds,
  monoImpulseSeeds,
  kineticImpulseSeeds,
  monoImpulseExtraSeeds,
  kineticImpulseExtraSeeds,
} from "./lib/presets-data.js";
import { parseBlockText, isBlockSourceEmpty } from "./lib/text-blocks.js";
import { AudioEngine, AUDIO_MAPPINGS, applyAudioModulation, audioLetterDeltas } from "./lib/audio.js";
import {
  fingerprintFile,
  readId3Tags,
  generateProfile,
  loadProfiles,
  saveProfile,
  getProfile,
  hashToSeed,
} from "./lib/track-profile.js";

const canvas = document.querySelector("#editorCanvas");
const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true, willReadFrequently: false });
const stage = document.querySelector("#stage");
const statusReadout = document.querySelector("#statusReadout");

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

const controls = {
  textInput: document.querySelector("#textInput"),
  blockModeToggle: document.querySelector("#blockModeToggle"),
  blockTextInput: document.querySelector("#blockTextInput"),
  blockModeHint: document.querySelector("#blockModeHint"),
  audioFileInput: document.querySelector("#audioFileInput"),
  audioPlayButton: document.querySelector("#audioPlayButton"),
  audioClearButton: document.querySelector("#audioClearButton"),
  audioSeek: document.querySelector("#audioSeek"),
  audioTrackName: document.querySelector("#audioTrackName"),
  audioTimeReadout: document.querySelector("#audioTimeReadout"),
  audioStatusLabel: document.querySelector("#audioStatusLabel"),
  audioDropText: document.querySelector("#audioDropText"),
  audioReactiveToggle: document.querySelector("#audioReactiveToggle"),
  audioMapping: document.querySelector("#audioMapping"),
  audioVisualMode: document.querySelector("#audioVisualMode"),
  audioIntensity: document.querySelector("#audioIntensity"),
  audioModeAmount: document.querySelector("#audioModeAmount"),
  audioTriggerSharpness: document.querySelector("#audioTriggerSharpness"),
  audioMeterOverlayToggle: document.querySelector("#audioMeterOverlayToggle"),
  audioMeterOverlaySize: document.querySelector("#audioMeterOverlaySize"),
  audioBeatDepth: document.querySelector("#audioBeatDepth"),
  audioBeatRelease: document.querySelector("#audioBeatRelease"),
  audioBeatSensitivity: document.querySelector("#audioBeatSensitivity"),
  audioCellAmount: document.querySelector("#audioCellAmount"),
  audioContourAmount: document.querySelector("#audioContourAmount"),
  audioBpmLockToggle: document.querySelector("#audioBpmLockToggle"),
  audioBeatDivision: document.querySelector("#audioBeatDivision"),
  audioRoleMode: document.querySelector("#audioRoleMode"),
  audioReadableChaosToggle: document.querySelector("#audioReadableChaosToggle"),
  audioReadableLock: document.querySelector("#audioReadableLock"),
  audioBrushToggle: document.querySelector("#audioBrushToggle"),
  audioBrushAmount: document.querySelector("#audioBrushAmount"),
  audioBrushMode: document.querySelector("#audioBrushMode"),
  audioDropSceneToggle: document.querySelector("#audioDropSceneToggle"),
  audioDropSceneMode: document.querySelector("#audioDropSceneMode"),
  audioOutlineToggle: document.querySelector("#audioOutlineToggle"),
  audioOutlineAmount: document.querySelector("#audioOutlineAmount"),
  audioMeters: document.querySelector("#audioMeters"),
  imageExportFormat: document.querySelector("#imageExportFormat"),
  imageExportScale: document.querySelector("#imageExportScale"),
  imageExportQuality: document.querySelector("#imageExportQuality"),
  imageExportPadding: document.querySelector("#imageExportPadding"),
  photoModeToggle: document.querySelector("#photoModeToggle"),
  photoUpload: document.querySelector("#photoUpload"),
  photoStatus: document.querySelector("#photoStatus"),
  photoCanvasSizeMode: document.querySelector("#photoCanvasSizeMode"),
  photoCanvasWidth: document.querySelector("#photoCanvasWidth"),
  photoCanvasHeight: document.querySelector("#photoCanvasHeight"),
  photoFit: document.querySelector("#photoFit"),
  photoBlend: document.querySelector("#photoBlend"),
  photoPalette: document.querySelector("#photoPalette"),
  photoMaskShape: document.querySelector("#photoMaskShape"),
  photoKeyMode: document.querySelector("#photoKeyMode"),
  photoWarpMode: document.querySelector("#photoWarpMode"),
  photoOpacity: document.querySelector("#photoOpacity"),
  photoScale: document.querySelector("#photoScale"),
  photoX: document.querySelector("#photoX"),
  photoY: document.querySelector("#photoY"),
  photoRotate: document.querySelector("#photoRotate"),
  photoSkewX: document.querySelector("#photoSkewX"),
  photoSkewY: document.querySelector("#photoSkewY"),
  photoBrightness: document.querySelector("#photoBrightness"),
  photoContrast: document.querySelector("#photoContrast"),
  photoSaturate: document.querySelector("#photoSaturate"),
  photoHue: document.querySelector("#photoHue"),
  photoThreshold: document.querySelector("#photoThreshold"),
  photoDither: document.querySelector("#photoDither"),
  photoPosterize: document.querySelector("#photoPosterize"),
  photoDuotone: document.querySelector("#photoDuotone"),
  photoSolarize: document.querySelector("#photoSolarize"),
  photoPixelate: document.querySelector("#photoPixelate"),
  photoBlur: document.querySelector("#photoBlur"),
  photoSharpen: document.querySelector("#photoSharpen"),
  photoChannelShift: document.querySelector("#photoChannelShift"),
  photoGlitch: document.querySelector("#photoGlitch"),
  photoScanlines: document.querySelector("#photoScanlines"),
  photoHalftone: document.querySelector("#photoHalftone"),
  photoGrain: document.querySelector("#photoGrain"),
  photoEdge: document.querySelector("#photoEdge"),
  photoVignette: document.querySelector("#photoVignette"),
  photoMaskRound: document.querySelector("#photoMaskRound"),
  photoMaskFeather: document.querySelector("#photoMaskFeather"),
  photoKeyCut: document.querySelector("#photoKeyCut"),
  photoWarp: document.querySelector("#photoWarp"),
  photoInvert: document.querySelector("#photoInvert"),
  effectStackMode: document.querySelector("#effectStackMode"),
  effectPostToggle: document.querySelector("#effectPostToggle"),
  layerBackgroundToggle: document.querySelector("#layerBackgroundToggle"),
  layerBackgroundOpacity: document.querySelector("#layerBackgroundOpacity"),
  layerPhotoToggle: document.querySelector("#layerPhotoToggle"),
  layerPhotoOpacity: document.querySelector("#layerPhotoOpacity"),
  layerTextToggle: document.querySelector("#layerTextToggle"),
  layerTextOpacity: document.querySelector("#layerTextOpacity"),
  layerGraphicsToggle: document.querySelector("#layerGraphicsToggle"),
  layerGraphicsOpacity: document.querySelector("#layerGraphicsOpacity"),
  layerImpulseToggle: document.querySelector("#layerImpulseToggle"),
  layerImpulseOpacity: document.querySelector("#layerImpulseOpacity"),
  layerElectricToggle: document.querySelector("#layerElectricToggle"),
  layerElectricOpacity: document.querySelector("#layerElectricOpacity"),
  layerAudioToggle: document.querySelector("#layerAudioToggle"),
  layerAudioOpacity: document.querySelector("#layerAudioOpacity"),
  liveRecordButton: document.querySelector("#liveRecordButton"),
  liveRecordFormat: document.querySelector("#liveRecordFormat"),
  liveRecordBitrate: document.querySelector("#liveRecordBitrate"),
  liveRecordStatus: document.querySelector("#liveRecordStatus"),
  liveRecordTimer: document.querySelector("#liveRecordTimer"),
  generateFromTextButton: document.querySelector("#generateFromTextButton"),
  audioChip: document.querySelector("#audioChip"),
  audioChipName: document.querySelector("#audioChipName"),
  audioChipBpm: document.querySelector("#audioChipBpm"),
  audioChipTime: document.querySelector("#audioChipTime"),
  audioWaveform: document.querySelector("#audioWaveform"),
  addMarkerButton: document.querySelector("#addMarkerButton"),
  audioMarkersList: document.querySelector("#audioMarkersList"),
  lyricsModeToggle: document.querySelector("#lyricsModeToggle"),
  lyricsPanel: document.querySelector("#lyricsPanel"),
  lyricsList: document.querySelector("#lyricsList"),
  addLyricButton: document.querySelector("#addLyricButton"),
  lyricsTransitionSelect: document.querySelector("#lyricsTransitionSelect"),
  lyricsAnchorSelect: document.querySelector("#lyricsAnchorSelect"),
  lyricsDurationInput: document.querySelector("#lyricsDurationInput"),
  lyricsBulkTextarea: document.querySelector("#lyricsBulkTextarea"),
  lyricsBulkLoadButton: document.querySelector("#lyricsBulkLoadButton"),
  lyricsBulkClearButton: document.querySelector("#lyricsBulkClearButton"),
  lyricsBulkRemaining: document.querySelector("#lyricsBulkRemaining"),
  lyricsImportLrcButton: document.querySelector("#lyricsImportLrcButton"),
  lyricsExportLrcButton: document.querySelector("#lyricsExportLrcButton"),
  lyricsResetAllButton: document.querySelector("#lyricsResetAllButton"),
  audioChipLyric: document.querySelector("#audioChipLyric"),
  undoButton: document.querySelector("#undoButton"),
  redoButton: document.querySelector("#redoButton"),
  shortcutsButton: document.querySelector("#shortcutsButton"),
  themeButton: document.querySelector("#themeButton"),
  audioBpmReadout: document.querySelector("#audioBpmReadout"),
  audioCentroidReadout: document.querySelector("#audioCentroidReadout"),
  audioStereoReadout: document.querySelector("#audioStereoReadout"),
  audioDropReadout: document.querySelector("#audioDropReadout"),
  audioSectionReadout: document.querySelector("#audioSectionReadout"),
  readableBlastToggle: document.querySelector("#readableBlastToggle"),
  readableBlastMode: document.querySelector("#readableBlastMode"),
  readableTextLock: document.querySelector("#readableTextLock"),
  readableBlastAmount: document.querySelector("#readableBlastAmount"),
  readableBlastAudio: document.querySelector("#readableBlastAudio"),
  readableBlastDensity: document.querySelector("#readableBlastDensity"),
  generateProfileButton: document.querySelector("#generateProfileButton"),
  generateAbPairButton: document.querySelector("#generateAbPairButton"),
  autoLoadProfileToggle: document.querySelector("#autoLoadProfileToggle"),
  trackProfileInfo: document.querySelector("#trackProfileInfo"),
  pairFromPresetsAButton: document.querySelector("#pairFromPresetsAButton"),
  pairFromPresetsBButton: document.querySelector("#pairFromPresetsBButton"),
  pairFromPresetsBothButton: document.querySelector("#pairFromPresetsBothButton"),
  slotPresetA: document.querySelector("#slotPresetA"),
  slotPresetB: document.querySelector("#slotPresetB"),
  autoCycleToggle: document.querySelector("#autoCycleToggle"),
  autoCycleSpeed: document.querySelector("#autoCycleSpeed"),
  presetSelect: document.querySelector("#presetSelect"),
  userPresetName: document.querySelector("#userPresetName"),
  importUserPresetFile: document.querySelector("#importUserPresetFile"),
  fontSelect: document.querySelector("#fontSelect"),
  fontUpload: document.querySelector("#fontUpload"),
  googleFontInput: document.querySelector("#googleFontInput"),
  fontSize: document.querySelector("#fontSize"),
  fontWeight: document.querySelector("#fontWeight"),
  tracking: document.querySelector("#tracking"),
  italic: document.querySelector("#italic"),
  wave: document.querySelector("#wave"),
  frequency: document.querySelector("#frequency"),
  twist: document.querySelector("#twist"),
  shear: document.querySelector("#shear"),
  pinch: document.querySelector("#pinch"),
  jitter: document.querySelector("#jitter"),
  trail: document.querySelector("#trail"),
  depth: document.querySelector("#depth"),
  arc: document.querySelector("#arc"),
  bulge: document.querySelector("#bulge"),
  perspective: document.querySelector("#perspective"),
  slice: document.querySelector("#slice"),
  spin: document.querySelector("#spin"),
  ripple: document.querySelector("#ripple"),
  blockShift: document.querySelector("#blockShift"),
  fisheye: document.querySelector("#fisheye"),
  vectorPull: document.querySelector("#vectorPull"),
  orbitWarp: document.querySelector("#orbitWarp"),
  tunnelWarp: document.querySelector("#tunnelWarp"),
  fanWarp: document.querySelector("#fanWarp"),
  charMode: document.querySelector("#charMode"),
  charLetterStagger: document.querySelector("#charLetterStagger"),
  charWidthFlux: document.querySelector("#charWidthFlux"),
  charEdgePull: document.querySelector("#charEdgePull"),
  charCoreLock: document.querySelector("#charCoreLock"),
  charSignalTear: document.querySelector("#charSignalTear"),
  charGlyphTension: document.querySelector("#charGlyphTension"),
  charBaselineDrift: document.querySelector("#charBaselineDrift"),
  charCounterPull: document.querySelector("#charCounterPull"),
  charEdgeRipple: document.querySelector("#charEdgeRipple"),
  charStemStretch: document.querySelector("#charStemStretch"),
  charPhase: document.querySelector("#charPhase"),
  charFragment: document.querySelector("#charFragment"),
  charGravity: document.querySelector("#charGravity"),
  charContourInflate: document.querySelector("#charContourInflate"),
  charTerminalDrag: document.querySelector("#charTerminalDrag"),
  charCounterTwist: document.querySelector("#charCounterTwist"),
  charLetterRotate: document.querySelector("#charLetterRotate"),
  charStepQuantize: document.querySelector("#charStepQuantize"),
  charRouteBend: document.querySelector("#charRouteBend"),
  charImpulseAngle: document.querySelector("#charImpulseAngle"),
  charInkSpread: document.querySelector("#charInkSpread"),
  threeMode: document.querySelector("#threeMode"),
  threeDepth: document.querySelector("#threeDepth"),
  threeBend: document.querySelector("#threeBend"),
  threeSkew: document.querySelector("#threeSkew"),
  threeRotateX: document.querySelector("#threeRotateX"),
  threeRotateY: document.querySelector("#threeRotateY"),
  threeRotateZ: document.querySelector("#threeRotateZ"),
  threeZoom: document.querySelector("#threeZoom"),
  threePerspective: document.querySelector("#threePerspective"),
  threeExtrude: document.querySelector("#threeExtrude"),
  threeRelief: document.querySelector("#threeRelief"),
  threeLight: document.querySelector("#threeLight"),
  fillMode: document.querySelector("#fillMode"),
  fillAlpha: document.querySelector("#fillAlpha"),
  strokeMode: document.querySelector("#strokeMode"),
  strokeAlign: document.querySelector("#strokeAlign"),
  textureMode: document.querySelector("#textureMode"),
  filterMode: document.querySelector("#filterMode"),
  dotBodyMode: document.querySelector("#dotBodyMode"),
  patternScale: document.querySelector("#patternScale"),
  strokeWidth: document.querySelector("#strokeWidth"),
  strokeOffset: document.querySelector("#strokeOffset"),
  outlineLayers: document.querySelector("#outlineLayers"),
  outlineGap: document.querySelector("#outlineGap"),
  strokeBreak: document.querySelector("#strokeBreak"),
  inlineCut: document.querySelector("#inlineCut"),
  holePunch: document.querySelector("#holePunch"),
  pixelate: document.querySelector("#pixelate"),
  roughen: document.querySelector("#roughen"),
  dotSize: document.querySelector("#dotSize"),
  dotSpacing: document.querySelector("#dotSpacing"),
  dotDropout: document.querySelector("#dotDropout"),
  dotJitter: document.querySelector("#dotJitter"),
  edgeImpulse: document.querySelector("#edgeImpulse"),
  edgeClump: document.querySelector("#edgeClump"),
  edgeDotSize: document.querySelector("#edgeDotSize"),
  edgeSpread: document.querySelector("#edgeSpread"),
  edgeBreak: document.querySelector("#edgeBreak"),
  glow: document.querySelector("#glow"),
  textureAmount: document.querySelector("#textureAmount"),
  filterAmount: document.querySelector("#filterAmount"),
  filterBlur: document.querySelector("#filterBlur"),
  filterContrast: document.querySelector("#filterContrast"),
  filterFeedback: document.querySelector("#filterFeedback"),
  strokeColor: document.querySelector("#strokeColor"),
  editionText: document.querySelector("#editionText"),
  microText: document.querySelector("#microText"),
  overlayDensity: document.querySelector("#overlayDensity"),
  lineWork: document.querySelector("#lineWork"),
  graphicMode: document.querySelector("#graphicMode"),
  graphicBrushMode: document.querySelector("#graphicBrushMode"),
  graphicDrawToggle: document.querySelector("#graphicDrawToggle"),
  audioBrushBakeButton: document.querySelector("#audioBrushBakeButton"),
  flashStyle: document.querySelector("#flashStyle"),
  flashPlacement: document.querySelector("#flashPlacement"),
  flashCount: document.querySelector("#flashCount"),
  flashSize: document.querySelector("#flashSize"),
  flashSpread: document.querySelector("#flashSpread"),
  flashEntropy: document.querySelector("#flashEntropy"),
  flashRays: document.querySelector("#flashRays"),
  flashTrail: document.querySelector("#flashTrail"),
  graphicDensity: document.querySelector("#graphicDensity"),
  graphicLineWeight: document.querySelector("#graphicLineWeight"),
  graphicPulse: document.querySelector("#graphicPulse"),
  graphicJitter: document.querySelector("#graphicJitter"),
  graphicLength: document.querySelector("#graphicLength"),
  graphicSpread: document.querySelector("#graphicSpread"),
  graphicStep: document.querySelector("#graphicStep"),
  graphicGlow: document.querySelector("#graphicGlow"),
  graphicDash: document.querySelector("#graphicDash"),
  graphicDrift: document.querySelector("#graphicDrift"),
  graphicNodeSize: document.querySelector("#graphicNodeSize"),
  graphicColor: document.querySelector("#graphicColor"),
  techBoxesToggle: document.querySelector("#techBoxesToggle"),
  codeLinesToggle: document.querySelector("#codeLinesToggle"),
  browserStripToggle: document.querySelector("#browserStripToggle"),
  badgesToggle: document.querySelector("#badgesToggle"),
  registrationToggle: document.querySelector("#registrationToggle"),
  layoutMode: document.querySelector("#layoutMode"),
  layoutSplit: document.querySelector("#layoutSplit"),
  layoutTilt: document.querySelector("#layoutTilt"),
  layoutInset: document.querySelector("#layoutInset"),
  plasticShine: document.querySelector("#plasticShine"),
  electricMode: document.querySelector("#electricMode"),
  electricVoltage: document.querySelector("#electricVoltage"),
  electricCurrent: document.querySelector("#electricCurrent"),
  electricFrequency: document.querySelector("#electricFrequency"),
  electricStatic: document.querySelector("#electricStatic"),
  electricArcs: document.querySelector("#electricArcs"),
  electricTraces: document.querySelector("#electricTraces"),
  electricNeon: document.querySelector("#electricNeon"),
  electricOverload: document.querySelector("#electricOverload"),
  canvasSizeMode: document.querySelector("#canvasSizeMode"),
  canvasWidth: document.querySelector("#canvasWidth"),
  canvasHeight: document.querySelector("#canvasHeight"),
  impulseMode: document.querySelector("#impulseMode"),
  impulseField: document.querySelector("#impulseField"),
  impulseBend: document.querySelector("#impulseBend"),
  impulseBit: document.querySelector("#impulseBit"),
  impulseSparks: document.querySelector("#impulseSparks"),
  impulseJump: document.querySelector("#impulseJump"),
  impulseDebris: document.querySelector("#impulseDebris"),
  impulseTopo: document.querySelector("#impulseTopo"),
  impulseBoot: document.querySelector("#impulseBoot"),
  impulseReadability: document.querySelector("#impulseReadability"),
  impulseRays: document.querySelector("#impulseRays"),
  impulseRings: document.querySelector("#impulseRings"),
  impulseTicks: document.querySelector("#impulseTicks"),
  letterX: document.querySelector("#letterX"),
  letterY: document.querySelector("#letterY"),
  letterScale: document.querySelector("#letterScale"),
  letterRotate: document.querySelector("#letterRotate"),
  letterWave: document.querySelector("#letterWave"),
  letterTwist: document.querySelector("#letterTwist"),
  letterPinch: document.querySelector("#letterPinch"),
  glyphPointX: document.querySelector("#glyphPointX"),
  glyphPointY: document.querySelector("#glyphPointY"),
  fillColor: document.querySelector("#fillColor"),
  shadowColor: document.querySelector("#shadowColor"),
  meshColor: document.querySelector("#meshColor"),
  backgroundColor: document.querySelector("#backgroundColor"),
  textVisibleToggle: document.querySelector("#textVisibleToggle"),
  stageGridToggle: document.querySelector("#stageGridToggle"),
  stageShardsToggle: document.querySelector("#stageShardsToggle"),
  lettersOnlyToggle: document.querySelector("#lettersOnlyToggle"),
  transparentToggle: document.querySelector("#transparentToggle"),
  highResToggle: document.querySelector("#highResToggle"),
  cellX: document.querySelector("#cellX"),
  cellY: document.querySelector("#cellY"),
  cellScale: document.querySelector("#cellScale"),
  cellTwist: document.querySelector("#cellTwist"),
  cellBulge: document.querySelector("#cellBulge"),
  brushMode: document.querySelector("#brushMode"),
  brushSize: document.querySelector("#brushSize"),
  brushStrength: document.querySelector("#brushStrength"),
  pinRadius: document.querySelector("#pinRadius"),
  pinStrength: document.querySelector("#pinStrength"),
  keyframeToggle: document.querySelector("#keyframeToggle"),
  keyframeEase: document.querySelector("#keyframeEase"),
  keyframeTransitionMode: document.querySelector("#keyframeTransitionMode"),
  keyframeCycleMode: document.querySelector("#keyframeCycleMode"),
  keyframeBlend: document.querySelector("#keyframeBlend"),
  keyframeStagger: document.querySelector("#keyframeStagger"),
  keyframeImpact: document.querySelector("#keyframeImpact"),
  keyframeHold: document.querySelector("#keyframeHold"),
  lockTextToggle: document.querySelector("#lockTextToggle"),
  lockFontToggle: document.querySelector("#lockFontToggle"),
  lockColorToggle: document.querySelector("#lockColorToggle"),
  lockLayoutToggle: document.querySelector("#lockLayoutToggle"),
  lockFxToggle: document.querySelector("#lockFxToggle"),
  lockDeformToggle: document.querySelector("#lockDeformToggle"),
  motionLoop: document.querySelector("#motionLoop"),
  motionSmoothToggle: document.querySelector("#motionSmoothToggle"),
  motionQuality: document.querySelector("#motionQuality"),
  motionAutoQualityToggle: document.querySelector("#motionAutoQualityToggle"),
  performanceReadout: document.querySelector("#performanceReadout"),
  motionFps: document.querySelector("#motionFps"),
  motionDuration: document.querySelector("#motionDuration"),
  motionSpeed: document.querySelector("#motionSpeed"),
  motionAmount: document.querySelector("#motionAmount"),
  motionWave: document.querySelector("#motionWave"),
  motionTwist: document.querySelector("#motionTwist"),
  motionDrift: document.querySelector("#motionDrift"),
  motionEcho: document.querySelector("#motionEcho"),
  motionBlur: document.querySelector("#motionBlur"),
  motionPosterize: document.querySelector("#motionPosterize"),
  motionStrobe: document.querySelector("#motionStrobe"),
  motionScan: document.querySelector("#motionScan"),
  motionNoise: document.querySelector("#motionNoise"),
  motionZoom: document.querySelector("#motionZoom"),
  motionRotate: document.querySelector("#motionRotate"),
  motionPhaseShift: document.querySelector("#motionPhaseShift"),
  motionCells: document.querySelector("#motionCells"),
  cameraReactiveToggle: document.querySelector("#cameraReactiveToggle"),
  cameraReactionMode: document.querySelector("#cameraReactionMode"),
  cameraPreviewToggle: document.querySelector("#cameraPreviewToggle"),
  cameraStageToggle: document.querySelector("#cameraStageToggle"),
  cameraVideoStyle: document.querySelector("#cameraVideoStyle"),
  cameraHandMode: document.querySelector("#cameraHandMode"),
  cameraVideoPlacement: document.querySelector("#cameraVideoPlacement"),
  cameraSensitivity: document.querySelector("#cameraSensitivity"),
  cameraAmount: document.querySelector("#cameraAmount"),
  cameraDecay: document.querySelector("#cameraDecay"),
  cameraSparks: document.querySelector("#cameraSparks"),
  cameraVideoOpacity: document.querySelector("#cameraVideoOpacity"),
  cameraVideoThreshold: document.querySelector("#cameraVideoThreshold"),
  cameraVideoEdge: document.querySelector("#cameraVideoEdge"),
  cameraTrail: document.querySelector("#cameraTrail"),
  cameraHandBreak: document.querySelector("#cameraHandBreak"),
  cameraHandStretch: document.querySelector("#cameraHandStretch"),
  cameraPixelTear: document.querySelector("#cameraPixelTear"),
  cameraStatus: document.querySelector("#cameraStatus"),
  cameraMeterFill: document.querySelector("#cameraMeterFill"),
  cameraHeadMeter: document.querySelector("#cameraHeadMeter"),
  cameraLeftHandMeter: document.querySelector("#cameraLeftHandMeter"),
  cameraRightHandMeter: document.querySelector("#cameraRightHandMeter"),
  cameraVectorReadout: document.querySelector("#cameraVectorReadout"),
  cameraPreviewPanel: document.querySelector("#cameraPreviewPanel"),
  cameraPreviewVideo: document.querySelector("#cameraPreviewVideo"),
  motionTimeSlider: document.querySelector("#motionTimeSlider"),
  animFormat: document.querySelector("#animFormat"),
  animSize: document.querySelector("#animSize"),
  animQuality: document.querySelector("#animQuality"),
  animWidth: document.querySelector("#animWidth"),
  animHeight: document.querySelector("#animHeight"),
  animFps: document.querySelector("#animFps"),
  animDuration: document.querySelector("#animDuration"),
  animBitrate: document.querySelector("#animBitrate"),
  meshToggle: document.querySelector("#meshToggle"),
  letterEditToggle: document.querySelector("#letterEditToggle"),
  meshEditToggle: document.querySelector("#meshEditToggle"),
  threeEditToggle: document.querySelector("#threeEditToggle"),
  brushToggle: document.querySelector("#brushToggle"),
  pinToggle: document.querySelector("#pinToggle"),
  glyphPointToggle: document.querySelector("#glyphPointToggle"),
  ghostToggle: document.querySelector("#ghostToggle"),
  trailToggle: document.querySelector("#trailToggle"),
};

const buttons = {
  exportPng: document.querySelector("#exportPngButton"),
  exportSvg: document.querySelector("#exportSvgButton"),
  exportAnimation: document.querySelector("#exportAnimationButton"),
  reset: document.querySelector("#resetButton"),
  randomize: document.querySelector("#randomizeButton"),
  presetApply: document.querySelector("#presetApplyButton"),
  saveUserPreset: document.querySelector("#saveUserPresetButton"),
  exportUserPreset: document.querySelector("#exportUserPresetButton"),
  importUserPreset: document.querySelector("#importUserPresetButton"),
  googleFont: document.querySelector("#googleFontButton"),
  letterReset: document.querySelector("#letterResetButton"),
  letterStagger: document.querySelector("#letterStaggerButton"),
  letterSecurity: document.querySelector("#letterSecurityButton"),
  glyphPointReset: document.querySelector("#glyphPointResetButton"),
  cellReset: document.querySelector("#cellResetButton"),
  brushClear: document.querySelector("#brushClearButton"),
  pinClear: document.querySelector("#pinClearButton"),
  mutate: document.querySelector("#mutateButton"),
  mutateSoft: document.querySelector("#mutateSoftButton"),
  mutateWild: document.querySelector("#mutateWildButton"),
  snapshot: document.querySelector("#snapshotButton"),
  captureA: document.querySelector("#captureAButton"),
  captureB: document.querySelector("#captureBButton"),
  swapKeyframes: document.querySelector("#swapKeyframesButton"),
  keyframeReset: document.querySelector("#keyframeResetButton"),
  clearVariants: document.querySelector("#clearVariantsButton"),
  clearBackground: document.querySelector("#clearBackgroundButton"),
  graphicClear: document.querySelector("#graphicClearButton"),
  flashGenerate: document.querySelector("#flashGenerateButton"),
  flashAdd: document.querySelector("#flashAddButton"),
  flashClear: document.querySelector("#flashClearButton"),
  photoClear: document.querySelector("#photoClearButton"),
  photoTextOff: document.querySelector("#photoTextOffButton"),
  photoOnly: document.querySelector("#photoOnlyButton"),
  layerReset: document.querySelector("#layerResetButton"),
  electricPreset: document.querySelector("#electricPresetButton"),
  impulsePreset: document.querySelector("#impulsePresetButton"),
  readableBlastPreset: document.querySelector("#readableBlastPresetButton"),
  threeReset: document.querySelector("#threeResetButton"),
  motionPlay: document.querySelector("#motionPlayButton"),
  motionReset: document.querySelector("#motionResetButton"),
  cameraToggle: document.querySelector("#cameraToggleButton"),
};

const defaultState = {
  handles: [
    { x: 0.13, y: 0.28 },
    { x: 0.83, y: 0.17 },
    { x: 0.78, y: 0.72 },
    { x: 0.2, y: 0.76 },
  ],
  // Block mode: when false, the legacy single-textarea / single-word
  // pipeline is used and everything renders exactly as before. When true,
  // text is read from blockText (markdown-like) and laid out as a poster.
  blockMode: false,
  blockText: "",
  toggles: {
    mesh: false,
    letters: false,
    meshEdit: false,
    threeEdit: false,
    brush: false,
    pins: false,
    glyphPoints: false,
    ghost: false,
    trail: false,
  },
  selectedLetter: 0,
  selectedPoint: "left",
  letterEdits: {},
  selectedCell: { col: 3, row: 2 },
  cellEdits: {},
  brushStrokes: [],
  graphicStrokes: [],
  photo: {
    name: "",
    width: 0,
    height: 0,
    version: 0,
  },
  pins: [],
  keyframes: {
    a: null,
    b: null,
  },
  variants: [],
  // Music markers: timeline-anchored snapshots. While the loaded track plays
  // through a marker's timestamp, the editor auto-applies its snapshot.
  audioMarkers: [],
  // Lyrics timeline. Each line { id, time, text } animates into the main
  // textInput via the selected transition while lyricsMode is on. Toggling
  // mode off restores the pre-mode textInput value.
  lyrics: [],
  lyricsMode: false,
  lyricsTransition: "typewriter",
  lyricsDuration: 0.6,
  // Where in the transition window the line's timestamp sits:
  //   "start"  — animation starts AT timestamp and ends after duration
  //   "center" — timestamp is the midpoint of the animation
  //   "end"    — animation ENDS at timestamp (best for syncing to beats)
  lyricsAnchor: "end",
  // Bulk queue of pre-typed lyric lines. tap-to-time (L key) pops the head
  // off this queue and stamps it at the current playback second.
  lyricsQueue: [],
  activeVariant: -1,
  motion: {
    playing: false,
    preset: "drift",
    time: 0,
    lastFrame: 0,
    raf: 0,
    timer: 0,
    lastRender: 0,
  },
};

const state = structuredClone(defaultState);
const offscreen = document.createElement("canvas");
const offCtx = offscreen.getContext("2d", { willReadFrequently: false });
// Block-mode highlight bands live in their own canvas so the main offscreen
// stays a clean monochrome silhouette compatible with the existing tint /
// composite pipeline. Empty in legacy mode.
const blockHighlightsCanvas = document.createElement("canvas");
const blockHighlightsCtx = blockHighlightsCanvas.getContext("2d", { willReadFrequently: false });
let blockHasHighlights = false;

// Audio engine — lazily created on first user gesture (file load / play).
const audioEngine = new AudioEngine();
let lastAudioBands = {
  bass: 0, mid: 0, treble: 0, level: 0, onset: 0,
  kick: 0, snare: 0, hat: 0,
  kickHit: 0, snareHit: 0, hatHit: 0, onsetHit: 0,
  centroid: 0, rms: 0, stereo: 0,
  drop: 0, bpm: 0, bpmConfidence: 0, multi: [0,0,0,0,0,0,0,0],
  analysis: null,
};
let audioMeterFrame = 0;
let lastAudioRenderAt = 0;
let lastAudioSection = "idle";
let currentTrackFingerprint = null;
let currentTrackTags = null;
const tintCache = (() => {
  const map = new Map();
  const LIMIT = 64;
  return {
    has(key) {
      return map.has(key);
    },
    get(key) {
      if (!map.has(key)) return undefined;
      const value = map.get(key);
      // Touch: move to most-recently-used end.
      map.delete(key);
      map.set(key, value);
      return value;
    },
    set(key, value) {
      if (map.has(key)) map.delete(key);
      map.set(key, value);
      while (map.size > LIMIT) {
        const oldest = map.keys().next().value;
        map.delete(oldest);
      }
      return this;
    },
    clear() {
      map.clear();
    },
    get size() {
      return map.size;
    },
  };
})();
const graphicLayerCache = (() => {
  const map = new Map();
  const LIMIT = 18;
  return {
    get(key) {
      if (!map.has(key)) return null;
      const value = map.get(key);
      map.delete(key);
      map.set(key, value);
      return value;
    },
    set(key, value) {
      if (map.has(key)) map.delete(key);
      map.set(key, value);
      while (map.size > LIMIT) {
        map.delete(map.keys().next().value);
      }
    },
    clear() {
      map.clear();
    },
  };
})();
const loadedGoogleFonts = new Set();
let renderQueued = false;
let renderFallback = 0;
let baseMetrics = { width: 1, height: 1 };
let isExporting = false;
let letterSignature = "";
let baseTextSignature = "";
let letterBounds = [];
let isScrubbingMotion = false;
let threeRenderer = null;
let activeRightPanel = "shape";
let threeScene = null;
let threeCamera = null;
let threeMesh = null;
let threeTexture = null;
let threeGeometry = null;
let threeTextureSource = null;
let threeAmbientLight = null;
let threeKeyLight = null;
let filterCanvas = null;
let lastMotionUiUpdate = 0;
let lastPerformanceUiUpdate = 0;
let lastRenderCost = 0;
let activeWorkflowMode = "";
const USER_PRESET_STORAGE_KEY = "electro.userPresets.v1";
let userPresets = {};
let animationExportQuality = "max";
let photoImage = null;
let photoLayerCache = { key: "", canvas: null };
let photoObjectUrl = "";
const cameraVideo = document.createElement("video");
cameraVideo.muted = true;
cameraVideo.playsInline = true;
cameraVideo.autoplay = true;
const cameraSampleCanvas = document.createElement("canvas");
cameraSampleCanvas.width = 96;
cameraSampleCanvas.height = 54;
const cameraSampleCtx = cameraSampleCanvas.getContext("2d", { willReadFrequently: true });
const cameraLayerCanvas = document.createElement("canvas");
const cameraTrailCanvas = document.createElement("canvas");
const cameraWarpCanvas = document.createElement("canvas");
let cameraStream = null;
let cameraRaf = 0;
let cameraLastSampleAt = 0;
let cameraPrevPixels = null;
let cameraStatusOverride = "";
const cameraMotion = {
  active: false,
  energy: 0,
  raw: 0,
  x: 0.5,
  y: 0.5,
  lastX: 0.5,
  lastY: 0.5,
  velocity: 0,
  size: 0,
  spreadX: 0,
  spreadY: 0,
  head: 0,
  leftHand: 0,
  rightHand: 0,
  lower: 0,
  hands: 0,
  headX: 0.5,
  headY: 0.28,
  leftHandX: 0.22,
  leftHandY: 0.62,
  rightHandX: 0.78,
  rightHandY: 0.62,
  brightness: 0,
  lastAt: 0,
};

const CELL_COLS = 7;
const CELL_ROWS = 5;

const rangeIds = [
  "fontSize",
  "fontWeight",
  "tracking",
  "italic",
  "wave",
  "frequency",
  "twist",
  "shear",
  "pinch",
  "jitter",
  "trail",
  "depth",
  "arc",
  "bulge",
  "perspective",
  "slice",
  "spin",
  "ripple",
  "blockShift",
  "fisheye",
  "vectorPull",
  "orbitWarp",
  "tunnelWarp",
  "fanWarp",
  "charLetterStagger",
  "charWidthFlux",
  "charEdgePull",
  "charCoreLock",
  "charSignalTear",
  "charGlyphTension",
  "charBaselineDrift",
  "charCounterPull",
  "charEdgeRipple",
  "charStemStretch",
  "charPhase",
  "charFragment",
  "charGravity",
  "charContourInflate",
  "charTerminalDrag",
  "charCounterTwist",
  "charLetterRotate",
  "charStepQuantize",
  "charRouteBend",
  "charImpulseAngle",
  "charInkSpread",
  "threeDepth",
  "threeBend",
  "threeSkew",
  "threeRotateX",
  "threeRotateY",
  "threeRotateZ",
  "threeZoom",
  "threePerspective",
  "threeExtrude",
  "threeRelief",
  "threeLight",
  "fillAlpha",
  "patternScale",
  "strokeWidth",
  "strokeOffset",
  "outlineLayers",
  "outlineGap",
  "strokeBreak",
  "inlineCut",
  "holePunch",
  "pixelate",
  "roughen",
  "dotSize",
  "dotSpacing",
  "dotDropout",
  "dotJitter",
  "edgeImpulse",
  "edgeClump",
  "edgeDotSize",
  "edgeSpread",
  "edgeBreak",
  "glow",
  "textureAmount",
  "filterAmount",
  "filterBlur",
  "filterContrast",
  "filterFeedback",
  "overlayDensity",
  "lineWork",
  "graphicDensity",
  "graphicLineWeight",
  "graphicPulse",
  "graphicJitter",
  "graphicLength",
  "graphicSpread",
  "graphicStep",
  "graphicGlow",
  "graphicDash",
  "graphicDrift",
  "graphicNodeSize",
  "photoOpacity",
  "photoScale",
  "photoX",
  "photoY",
  "photoRotate",
  "photoSkewX",
  "photoSkewY",
  "photoBrightness",
  "photoContrast",
  "photoSaturate",
  "photoHue",
  "photoThreshold",
  "photoDither",
  "photoPosterize",
  "photoDuotone",
  "photoSolarize",
  "photoPixelate",
  "photoBlur",
  "photoSharpen",
  "photoChannelShift",
  "photoGlitch",
  "photoScanlines",
  "photoHalftone",
  "photoGrain",
  "photoEdge",
  "photoVignette",
  "photoMaskRound",
  "photoMaskFeather",
  "photoKeyCut",
  "photoWarp",
  "photoInvert",
  "layerBackgroundOpacity",
  "layerPhotoOpacity",
  "layerTextOpacity",
  "layerGraphicsOpacity",
  "layerImpulseOpacity",
  "layerElectricOpacity",
  "layerAudioOpacity",
  "flashCount",
  "flashSize",
  "flashSpread",
  "flashEntropy",
  "flashRays",
  "flashTrail",
  "layoutSplit",
  "layoutTilt",
  "layoutInset",
  "plasticShine",
  "electricVoltage",
  "electricCurrent",
  "electricFrequency",
  "electricStatic",
  "electricArcs",
  "electricTraces",
  "electricNeon",
  "electricOverload",
  "impulseField",
  "impulseBend",
  "impulseBit",
  "impulseSparks",
  "impulseJump",
  "impulseDebris",
  "impulseTopo",
  "impulseBoot",
  "impulseReadability",
  "impulseRays",
  "impulseRings",
  "impulseTicks",
  "letterX",
  "letterY",
  "letterScale",
  "letterRotate",
  "letterWave",
  "letterTwist",
  "letterPinch",
  "glyphPointX",
  "glyphPointY",
  "cellX",
  "cellY",
  "cellScale",
  "cellTwist",
  "cellBulge",
  "brushSize",
  "brushStrength",
  "pinRadius",
  "pinStrength",
  "audioIntensity",
  "audioModeAmount",
  "audioTriggerSharpness",
  "audioMeterOverlaySize",
  "audioBeatSensitivity",
  "audioBeatDepth",
  "audioBeatRelease",
  "audioCellAmount",
  "audioContourAmount",
  "audioReadableLock",
  "audioBrushAmount",
  "audioOutlineAmount",
  "readableTextLock",
  "readableBlastAmount",
  "readableBlastAudio",
  "readableBlastDensity",
  "keyframeBlend",
  "motionFps",
  "motionDuration",
  "motionSpeed",
  "motionAmount",
  "motionWave",
  "motionTwist",
  "motionDrift",
  "motionEcho",
  "motionBlur",
  "motionPosterize",
  "motionStrobe",
  "motionScan",
  "motionNoise",
  "motionZoom",
  "motionRotate",
  "motionPhaseShift",
  "motionCells",
  "cameraSensitivity",
  "cameraAmount",
  "cameraDecay",
  "cameraSparks",
  "cameraVideoOpacity",
  "cameraVideoThreshold",
  "cameraVideoEdge",
  "cameraTrail",
  "cameraHandBreak",
  "cameraHandStretch",
  "cameraPixelTear",
  "animFps",
  "animDuration",
  "animBitrate",
];

const globalRangeIds = [
  "fontSize",
  "fontWeight",
  "tracking",
  "italic",
  "wave",
  "frequency",
  "twist",
  "shear",
  "pinch",
  "jitter",
  "trail",
  "depth",
  "arc",
  "bulge",
  "perspective",
  "slice",
  "spin",
  "ripple",
  "blockShift",
  "fisheye",
  "vectorPull",
  "orbitWarp",
  "tunnelWarp",
  "fanWarp",
  "charLetterStagger",
  "charWidthFlux",
  "charEdgePull",
  "charCoreLock",
  "charSignalTear",
  "charGlyphTension",
  "charBaselineDrift",
  "charCounterPull",
  "charEdgeRipple",
  "charStemStretch",
  "charPhase",
  "charFragment",
  "charGravity",
  "charContourInflate",
  "charTerminalDrag",
  "charCounterTwist",
  "charLetterRotate",
  "charStepQuantize",
  "charRouteBend",
  "charImpulseAngle",
  "charInkSpread",
  "threeDepth",
  "threeBend",
  "threeSkew",
  "threeRotateX",
  "threeRotateY",
  "threeRotateZ",
  "threeZoom",
  "threePerspective",
  "threeExtrude",
  "threeRelief",
  "threeLight",
];

const fxRangeIds = [
  "fillAlpha",
  "patternScale",
  "strokeWidth",
  "strokeOffset",
  "outlineLayers",
  "outlineGap",
  "strokeBreak",
  "inlineCut",
  "holePunch",
  "pixelate",
  "roughen",
  "dotSize",
  "dotSpacing",
  "dotDropout",
  "dotJitter",
  "edgeImpulse",
  "edgeClump",
  "edgeDotSize",
  "edgeSpread",
  "edgeBreak",
  "glow",
  "textureAmount",
  "filterAmount",
  "filterBlur",
  "filterContrast",
  "filterFeedback",
  "overlayDensity",
  "lineWork",
];

const graphicRangeIds = [
  "graphicDensity",
  "graphicLineWeight",
  "graphicPulse",
  "graphicJitter",
  "graphicLength",
  "graphicSpread",
  "graphicStep",
  "graphicGlow",
  "graphicDash",
  "graphicDrift",
  "graphicNodeSize",
];

const photoRangeIds = [
  "photoOpacity",
  "photoScale",
  "photoX",
  "photoY",
  "photoRotate",
  "photoSkewX",
  "photoSkewY",
  "photoBrightness",
  "photoContrast",
  "photoSaturate",
  "photoHue",
  "photoThreshold",
  "photoDither",
  "photoPosterize",
  "photoDuotone",
  "photoSolarize",
  "photoPixelate",
  "photoBlur",
  "photoSharpen",
  "photoChannelShift",
  "photoGlitch",
  "photoScanlines",
  "photoHalftone",
  "photoGrain",
  "photoEdge",
  "photoVignette",
  "photoMaskRound",
  "photoMaskFeather",
  "photoKeyCut",
  "photoWarp",
  "photoInvert",
];

const layerRangeIds = [
  "layerBackgroundOpacity",
  "layerPhotoOpacity",
  "layerTextOpacity",
  "layerGraphicsOpacity",
  "layerImpulseOpacity",
  "layerElectricOpacity",
  "layerAudioOpacity",
];

const layoutRangeIds = ["layoutSplit", "layoutTilt", "layoutInset", "plasticShine"];

const electricRangeIds = [
  "electricVoltage",
  "electricCurrent",
  "electricFrequency",
  "electricStatic",
  "electricArcs",
  "electricTraces",
  "electricNeon",
  "electricOverload",
];

const impulseRangeIds = [
  "impulseField",
  "impulseBend",
  "impulseBit",
  "impulseSparks",
  "impulseJump",
  "impulseDebris",
  "impulseTopo",
  "impulseBoot",
  "impulseReadability",
  "impulseRays",
  "impulseRings",
  "impulseTicks",
];

const fxToggleIds = [
  "techBoxesToggle",
  "codeLinesToggle",
  "browserStripToggle",
  "badgesToggle",
  "registrationToggle",
];

const letterRangeIds = [
  "letterX",
  "letterY",
  "letterScale",
  "letterRotate",
  "letterWave",
  "letterTwist",
  "letterPinch",
];

const cellRangeIds = ["cellX", "cellY", "cellScale", "cellTwist", "cellBulge"];

const glyphPointIds = ["left", "top", "right", "bottom", "center", "inner"];

const brushRangeIds = ["brushSize", "brushStrength", "pinRadius", "pinStrength"];

const keyframeRangeIds = ["keyframeBlend", "keyframeStagger", "keyframeImpact", "keyframeHold"];

const fontShapeRangeIds = ["fontSize", "fontWeight", "tracking", "italic"];

const deformationRangeIds = globalRangeIds.filter((id) => !fontShapeRangeIds.includes(id));

const morphRangeIds = [...deformationRangeIds, ...fxRangeIds, ...graphicRangeIds, ...photoRangeIds, ...layerRangeIds, ...layoutRangeIds, ...electricRangeIds, ...impulseRangeIds];

const colorIds = ["fillColor", "shadowColor", "meshColor", "backgroundColor", "strokeColor", "graphicColor"];

const selectMorphIds = [
  "fillMode",
  "strokeMode",
  "strokeAlign",
  "textureMode",
  "filterMode",
  "dotBodyMode",
  "charMode",
  "threeMode",
  "layoutMode",
  "electricMode",
  "impulseMode",
  "graphicMode",
  "graphicBrushMode",
  "photoFit",
  "photoBlend",
  "photoPalette",
  "photoMaskShape",
  "photoKeyMode",
  "photoWarpMode",
  "effectStackMode",
  "fontSelect",
];

const motionRangeIds = [
  "motionFps",
  "motionDuration",
  "motionSpeed",
  "motionAmount",
  "motionWave",
  "motionTwist",
  "motionDrift",
  "motionEcho",
  "motionBlur",
  "motionPosterize",
  "motionStrobe",
  "motionScan",
  "motionNoise",
  "motionZoom",
  "motionRotate",
  "motionPhaseShift",
  "motionCells",
  "cameraSensitivity",
  "cameraAmount",
  "cameraDecay",
  "cameraSparks",
  "cameraVideoOpacity",
  "cameraVideoThreshold",
  "cameraVideoEdge",
  "cameraTrail",
  "cameraHandBreak",
  "cameraHandStretch",
  "cameraPixelTear",
];

const defaultGlyphPoints = {
  left: { x: 0, y: 0 },
  top: { x: 0, y: 0 },
  right: { x: 0, y: 0 },
  bottom: { x: 0, y: 0 },
  center: { x: 0, y: 0 },
  inner: { x: 0, y: 0 },
};

const defaultLetterEdit = {
  x: 0,
  y: 0,
  scale: 100,
  rotate: 0,
  wave: 0,
  twist: 0,
  pinch: 0,
};

const defaultCellEdit = {
  x: 0,
  y: 0,
  scale: 100,
  twist: 0,
  bulge: 0,
};

const defaultFx = {
  fillMode: "solid",
  fillAlpha: 100,
  strokeMode: "solid",
  strokeAlign: "outside",
  textureMode: "none",
  filterMode: "none",
  dotBodyMode: "full",
  charMode: "off",
  threeMode: "none",
  patternScale: 16,
  strokeWidth: 0,
  strokeOffset: 0,
  outlineLayers: 1,
  outlineGap: 4,
  strokeBreak: 0,
  inlineCut: 0,
  holePunch: 0,
  pixelate: 1,
  roughen: 0,
  dotSize: 18,
  dotSpacing: 12,
  dotDropout: 8,
  dotJitter: 3,
  edgeImpulse: 0,
  edgeClump: 0,
  edgeDotSize: 10,
  edgeSpread: 28,
  edgeBreak: 42,
  glow: 0,
  textureAmount: 0,
  filterAmount: 0,
  filterBlur: 0,
  filterContrast: 100,
  filterFeedback: 0,
  strokeColor: "#efede4",
  overlayDensity: 0,
  lineWork: 0,
  graphicMode: "off",
  graphicBrushMode: "impulse",
  graphicDrawToggle: false,
  graphicDensity: 0,
  graphicLineWeight: 2.5,
  graphicPulse: 62,
  graphicJitter: 38,
  graphicLength: 96,
  graphicSpread: 44,
  graphicStep: 11,
  graphicGlow: 0,
  graphicDash: 34,
  graphicDrift: 0,
  graphicNodeSize: 6,
  graphicColor: "#f2f2ec",
  microText: "boot_fail_retry_sequence / data_wave_echo_noise / system.loop.active",
  techBoxesToggle: false,
  codeLinesToggle: false,
  browserStripToggle: false,
  badgesToggle: false,
  registrationToggle: false,
  layoutMode: "free",
  layoutSplit: 48,
  layoutTilt: 0,
  layoutInset: 18,
  plasticShine: 0,
  electricMode: "off",
  electricVoltage: 0,
  electricCurrent: 0,
  electricFrequency: 6,
  electricStatic: 0,
  electricArcs: 0,
  electricTraces: 0,
  electricNeon: 0,
  electricOverload: 0,
  impulseMode: "off",
  impulseField: 0,
  impulseBend: 62,
  impulseBit: 0,
  impulseSparks: 0,
  impulseJump: 0,
  impulseDebris: 0,
  impulseTopo: 0,
  impulseBoot: 0,
  impulseReadability: 72,
  impulseRays: 0,
  impulseRings: 0,
  impulseTicks: 0,
};

const characterControlPresets = {
  clear: {
    mode: "off",
    values: {
      charLetterStagger: 0, charWidthFlux: 0, charEdgePull: 0, charCoreLock: 0,
      charSignalTear: 0, charGlyphTension: 0, charBaselineDrift: 0, charCounterPull: 0,
      charEdgeRipple: 0, charStemStretch: 0, charPhase: 0, charFragment: 0, charGravity: 0,
      charContourInflate: 0, charTerminalDrag: 0, charCounterTwist: 0, charLetterRotate: 0,
      charStepQuantize: 0, charRouteBend: 0, charImpulseAngle: 0, charInkSpread: 0,
    },
  },
  security: {
    mode: "securitypulse",
    values: {
      charLetterStagger: 104, charWidthFlux: 48, charEdgePull: 58, charCoreLock: 72,
      charSignalTear: 28, charGlyphTension: 84, charBaselineDrift: -36, charCounterPull: 18,
      charEdgeRipple: 52, charStemStretch: 56, charPhase: 28, charFragment: 18, charGravity: 0,
      charContourInflate: 48, charTerminalDrag: 72, charCounterTwist: 24, charLetterRotate: 18,
      charStepQuantize: 36, charRouteBend: -34, charImpulseAngle: 18, charInkSpread: 22,
    },
  },
  edge: {
    mode: "edgepull",
    values: {
      charLetterStagger: 36, charWidthFlux: 72, charEdgePull: 124, charCoreLock: 66,
      charSignalTear: 14, charGlyphTension: 72, charBaselineDrift: 18, charCounterPull: 58,
      charEdgeRipple: 96, charStemStretch: 42, charPhase: 94, charFragment: 12, charGravity: 0,
      charContourInflate: 118, charTerminalDrag: 44, charCounterTwist: -34, charLetterRotate: 8,
      charStepQuantize: 0, charRouteBend: 24, charImpulseAngle: 94, charInkSpread: 58,
    },
  },
  counter: {
    mode: "edgepull",
    values: {
      charLetterStagger: 24, charWidthFlux: 40, charEdgePull: -68, charCoreLock: 82,
      charSignalTear: 0, charGlyphTension: -44, charBaselineDrift: 0, charCounterPull: 132,
      charEdgeRipple: 34, charStemStretch: -26, charPhase: 142, charFragment: 0, charGravity: 0,
      charContourInflate: -42, charTerminalDrag: 0, charCounterTwist: 126, charLetterRotate: 0,
      charStepQuantize: 0, charRouteBend: 0, charImpulseAngle: 142, charInkSpread: -18,
    },
  },
  stairs: {
    mode: "signalstairs",
    values: {
      charLetterStagger: 118, charWidthFlux: 54, charEdgePull: 28, charCoreLock: 76,
      charSignalTear: 136, charGlyphTension: 26, charBaselineDrift: 72, charCounterPull: -16,
      charEdgeRipple: 22, charStemStretch: 34, charPhase: 204, charFragment: 96, charGravity: -18,
      charContourInflate: 22, charTerminalDrag: 96, charCounterTwist: 0, charLetterRotate: 26,
      charStepQuantize: 116, charRouteBend: 78, charImpulseAngle: 204, charInkSpread: 0,
    },
  },
  baseline: {
    mode: "securitypulse",
    values: {
      charLetterStagger: 52, charWidthFlux: 30, charEdgePull: 18, charCoreLock: 82,
      charSignalTear: 20, charGlyphTension: 38, charBaselineDrift: 138, charCounterPull: 0,
      charEdgeRipple: 18, charStemStretch: 24, charPhase: 55, charFragment: 0, charGravity: 42,
      charContourInflate: 20, charTerminalDrag: 18, charCounterTwist: 0, charLetterRotate: -16,
      charStepQuantize: 18, charRouteBend: 112, charImpulseAngle: 55, charInkSpread: 12,
    },
  },
  stems: {
    mode: "edgepull",
    values: {
      charLetterStagger: 18, charWidthFlux: 94, charEdgePull: 42, charCoreLock: 74,
      charSignalTear: 0, charGlyphTension: 38, charBaselineDrift: 0, charCounterPull: -24,
      charEdgeRipple: 24, charStemStretch: 138, charPhase: 12, charFragment: 0, charGravity: 0,
      charContourInflate: 36, charTerminalDrag: 28, charCounterTwist: -16, charLetterRotate: 6,
      charStepQuantize: 0, charRouteBend: 0, charImpulseAngle: 12, charInkSpread: 46,
    },
  },
  liquid: {
    mode: "liquidsides",
    values: {
      charLetterStagger: 72, charWidthFlux: 118, charEdgePull: 96, charCoreLock: 52,
      charSignalTear: 28, charGlyphTension: 92, charBaselineDrift: -44, charCounterPull: 64,
      charEdgeRipple: 128, charStemStretch: 62, charPhase: 247, charFragment: 22, charGravity: 76,
      charContourInflate: 96, charTerminalDrag: -74, charCounterTwist: 64, charLetterRotate: -24,
      charStepQuantize: 0, charRouteBend: -96, charImpulseAngle: 247, charInkSpread: 72,
    },
  },
  electric: {
    mode: "electricbody",
    values: {
      charLetterStagger: 86, charWidthFlux: 86, charEdgePull: 74, charCoreLock: 78,
      charSignalTear: 104, charGlyphTension: 102, charBaselineDrift: 28, charCounterPull: 28,
      charEdgeRipple: 72, charStemStretch: 74, charPhase: 316, charFragment: 58, charGravity: -24,
      charContourInflate: 68, charTerminalDrag: 112, charCounterTwist: 32, charLetterRotate: 32,
      charStepQuantize: 62, charRouteBend: 54, charImpulseAngle: 316, charInkSpread: 38,
    },
  },
  fragment: {
    mode: "signalstairs",
    values: {
      charLetterStagger: 74, charWidthFlux: 44, charEdgePull: 20, charCoreLock: 62,
      charSignalTear: 128, charGlyphTension: 34, charBaselineDrift: -62, charCounterPull: 0,
      charEdgeRipple: 36, charStemStretch: 20, charPhase: 176, charFragment: 150, charGravity: 0,
      charContourInflate: 16, charTerminalDrag: 76, charCounterTwist: 0, charLetterRotate: 20,
      charStepQuantize: 138, charRouteBend: 24, charImpulseAngle: 176, charInkSpread: -12,
    },
  },
  quake: {
    mode: "typequake",
    values: {
      charLetterStagger: 136, charWidthFlux: 116, charEdgePull: 52, charCoreLock: 0,
      charSignalTear: 154, charGlyphTension: 120, charBaselineDrift: 48, charCounterPull: -44,
      charEdgeRipple: 82, charStemStretch: -58, charPhase: 301, charFragment: 138, charGravity: 62,
      charContourInflate: 82, charTerminalDrag: 128, charCounterTwist: -56, charLetterRotate: 58,
      charStepQuantize: 92, charRouteBend: -52, charImpulseAngle: 301, charInkSpread: 46,
    },
  },
  locked: {
    mode: "electricbody",
    values: {
      charLetterStagger: 68, charWidthFlux: 52, charEdgePull: 44, charCoreLock: 94,
      charSignalTear: 72, charGlyphTension: 58, charBaselineDrift: 0, charCounterPull: 32,
      charEdgeRipple: 42, charStemStretch: 48, charPhase: 88, charFragment: 34, charGravity: 0,
      charContourInflate: 34, charTerminalDrag: 52, charCounterTwist: 22, charLetterRotate: 14,
      charStepQuantize: 34, charRouteBend: 36, charImpulseAngle: 88, charInkSpread: 24,
    },
  },
};

const graphicControlPresets = {
  clean: {
    mode: "off",
    color: "#f2f2ec",
    values: {
      graphicDensity: 0, graphicLineWeight: 2.5, graphicPulse: 62, graphicJitter: 38,
      graphicLength: 96, graphicSpread: 44, graphicStep: 11, graphicGlow: 0,
      graphicDash: 34, graphicDrift: 0, graphicNodeSize: 6,
    },
  },
  dust: {
    mode: "retro-dust",
    color: "#ffffff",
    values: {
      graphicDensity: 92, graphicLineWeight: 1, graphicPulse: 72, graphicJitter: 88,
      graphicLength: 58, graphicSpread: 120, graphicStep: 7, graphicGlow: 0,
      graphicDash: 0, graphicDrift: -12, graphicNodeSize: 2,
    },
  },
  bands: {
    mode: "retro-bands",
    color: "#ffffff",
    values: {
      graphicDensity: 105, graphicLineWeight: 1, graphicPulse: 110, graphicJitter: 72,
      graphicLength: 86, graphicSpread: 138, graphicStep: 9, graphicGlow: 0,
      graphicDash: 78, graphicDrift: -20, graphicNodeSize: 2,
    },
  },
  hits: {
    mode: "retro-bursts",
    color: "#ffffff",
    values: {
      graphicDensity: 88, graphicLineWeight: 1.4, graphicPulse: 126, graphicJitter: 50,
      graphicLength: 98, graphicSpread: 72, graphicStep: 8, graphicGlow: 0,
      graphicDash: 0, graphicDrift: 0, graphicNodeSize: 3,
    },
  },
  snow: {
    mode: "retro-snow",
    color: "#ffffff",
    values: {
      graphicDensity: 116, graphicLineWeight: 1, graphicPulse: 92, graphicJitter: 128,
      graphicLength: 42, graphicSpread: 180, graphicStep: 5, graphicGlow: 0,
      graphicDash: 0, graphicDrift: 0, graphicNodeSize: 2,
    },
  },
  broken: {
    mode: "retro-signal",
    color: "#ffffff",
    values: {
      graphicDensity: 96, graphicLineWeight: 1.2, graphicPulse: 104, graphicJitter: 64,
      graphicLength: 126, graphicSpread: 94, graphicStep: 10, graphicGlow: 0,
      graphicDash: 72, graphicDrift: -30, graphicNodeSize: 2,
    },
  },
  comet: {
    mode: "retro-comet",
    color: "#ffffff",
    values: {
      graphicDensity: 82, graphicLineWeight: 1, graphicPulse: 130, graphicJitter: 58,
      graphicLength: 156, graphicSpread: 84, graphicStep: 9, graphicGlow: 0,
      graphicDash: 88, graphicDrift: -46, graphicNodeSize: 3,
    },
  },
  fullretro: {
    mode: "retro-all",
    color: "#ffffff",
    values: {
      graphicDensity: 112, graphicLineWeight: 1.2, graphicPulse: 126, graphicJitter: 88,
      graphicLength: 112, graphicSpread: 142, graphicStep: 9, graphicGlow: 0,
      graphicDash: 72, graphicDrift: -18, graphicNodeSize: 2,
    },
  },
};

const presets = {
  aero: {
    text: "underground",
    font: "Arial Black",
    values: {
      fontSize: 128,
      fontWeight: 900,
      tracking: -7,
      italic: 0,
      wave: 35,
      frequency: 3.1,
      twist: -46,
      shear: 58,
      pinch: -22,
      jitter: 18,
      trail: 72,
      depth: 62,
      arc: 0,
      bulge: 0,
      perspective: 0,
      slice: 0,
      spin: 0,
    },
    handles: [
      { x: 0.13, y: 0.28 },
      { x: 0.83, y: 0.17 },
      { x: 0.78, y: 0.72 },
      { x: 0.2, y: 0.76 },
    ],
    colors: ["#050507", "#5a82e8", "#ff2aa8", "#8d949f"],
  },
  liquid: {
    text: "melt type",
    font: "Impact",
    values: {
      fontSize: 146,
      fontWeight: 900,
      tracking: -5,
      italic: -8,
      wave: 72,
      frequency: 2.4,
      twist: 92,
      shear: -34,
      pinch: 52,
      jitter: 7,
      trail: 36,
      depth: 54,
      arc: 46,
      bulge: 62,
      perspective: -18,
      slice: 0,
      spin: 12,
    },
    handles: [
      { x: 0.16, y: 0.18 },
      { x: 0.88, y: 0.25 },
      { x: 0.72, y: 0.78 },
      { x: 0.11, y: 0.64 },
    ],
    colors: ["#080808", "#42d2ff", "#65f0a1", "#b3b7bb"],
  },
  poster: {
    text: "NOISE",
    font: "Georgia",
    values: {
      fontSize: 174,
      fontWeight: 850,
      tracking: -2,
      italic: 10,
      wave: -24,
      frequency: 5.8,
      twist: -105,
      shear: 86,
      pinch: -65,
      jitter: 46,
      trail: 104,
      depth: 90,
      arc: -52,
      bulge: -38,
      perspective: 42,
      slice: 26,
      spin: -8,
    },
    handles: [
      { x: 0.2, y: 0.16 },
      { x: 0.78, y: 0.3 },
      { x: 0.86, y: 0.68 },
      { x: 0.16, y: 0.8 },
    ],
    colors: ["#111111", "#f5bf48", "#ff2aa8", "#d4d0c2"],
  },
  signal: {
    text: "signal",
    font: "Courier New",
    values: {
      fontSize: 152,
      fontWeight: 900,
      tracking: -13,
      italic: 0,
      wave: 18,
      frequency: 8.4,
      twist: 36,
      shear: -96,
      pinch: 18,
      jitter: 66,
      trail: 118,
      depth: 34,
      arc: 0,
      bulge: -12,
      perspective: -62,
      slice: 92,
      spin: 0,
    },
    handles: [
      { x: 0.12, y: 0.38 },
      { x: 0.9, y: 0.13 },
      { x: 0.8, y: 0.86 },
      { x: 0.18, y: 0.62 },
    ],
    colors: ["#060607", "#5a82e8", "#ff4d4d", "#72787f"],
  },
  chrome: {
    text: "chrome",
    font: "Arial Black",
    values: {
      fontSize: 168,
      fontWeight: 900,
      tracking: -12,
      italic: -4,
      wave: -12,
      frequency: 2.8,
      twist: 24,
      shear: 68,
      pinch: -44,
      jitter: 4,
      trail: 48,
      depth: 118,
      arc: 74,
      bulge: -18,
      perspective: 88,
      slice: 0,
      spin: -18,
    },
    handles: [
      { x: 0.1, y: 0.21 },
      { x: 0.91, y: 0.18 },
      { x: 0.84, y: 0.78 },
      { x: 0.18, y: 0.71 },
    ],
    colors: ["#050506", "#e4eef7", "#65f0a1", "#6c7278"],
  },
  fold: {
    text: "FOLD",
    font: "Impact",
    values: {
      fontSize: 188,
      fontWeight: 900,
      tracking: -4,
      italic: 0,
      wave: 18,
      frequency: 3.6,
      twist: -116,
      shear: -18,
      pinch: 28,
      jitter: 10,
      trail: 38,
      depth: 108,
      arc: -18,
      bulge: 24,
      perspective: -106,
      slice: 36,
      spin: 22,
    },
    handles: [
      { x: 0.18, y: 0.16 },
      { x: 0.76, y: 0.25 },
      { x: 0.92, y: 0.74 },
      { x: 0.12, y: 0.84 },
    ],
    colors: ["#0a0908", "#f5bf48", "#5a82e8", "#a8a394"],
  },
  spiral: {
    text: "spiral",
    font: "Georgia",
    values: {
      fontSize: 158,
      fontWeight: 850,
      tracking: -8,
      italic: 12,
      wave: 68,
      frequency: 4.2,
      twist: 122,
      shear: -42,
      pinch: 62,
      jitter: 12,
      trail: 82,
      depth: 86,
      arc: 58,
      bulge: 86,
      perspective: 28,
      slice: 0,
      spin: 74,
    },
    handles: [
      { x: 0.22, y: 0.22 },
      { x: 0.82, y: 0.1 },
      { x: 0.77, y: 0.84 },
      { x: 0.18, y: 0.68 },
    ],
    colors: ["#050507", "#ff2aa8", "#65f0a1", "#7f8891"],
  },
  sliced: {
    text: "sliced",
    font: "Courier New",
    values: {
      fontSize: 162,
      fontWeight: 900,
      tracking: -15,
      italic: 0,
      wave: 6,
      frequency: 7.6,
      twist: -18,
      shear: 22,
      pinch: -18,
      jitter: 74,
      trail: 116,
      depth: 48,
      arc: 0,
      bulge: 0,
      perspective: 0,
      slice: 112,
      spin: 0,
    },
    handles: [
      { x: 0.08, y: 0.32 },
      { x: 0.88, y: 0.25 },
      { x: 0.88, y: 0.76 },
      { x: 0.1, y: 0.68 },
    ],
    colors: ["#08090a", "#65f0a1", "#ff2aa8", "#596168"],
  },
  bubble: {
    text: "bubble",
    font: "Trebuchet MS",
    values: {
      fontSize: 170,
      fontWeight: 900,
      tracking: -10,
      italic: 0,
      wave: 42,
      frequency: 2.1,
      twist: 34,
      shear: 8,
      pinch: 72,
      jitter: 3,
      trail: 34,
      depth: 44,
      arc: 66,
      bulge: 114,
      perspective: -18,
      slice: 0,
      spin: 18,
    },
    handles: [
      { x: 0.15, y: 0.2 },
      { x: 0.84, y: 0.2 },
      { x: 0.82, y: 0.78 },
      { x: 0.15, y: 0.78 },
    ],
    colors: ["#060708", "#42d2ff", "#f5bf48", "#aab2bd"],
  },
  brutal: {
    text: "BRUTAL",
    font: "Impact",
    values: {
      fontSize: 188,
      fontWeight: 900,
      tracking: -9,
      italic: -8,
      wave: -72,
      frequency: 5.4,
      twist: -126,
      shear: 118,
      pinch: -78,
      jitter: 54,
      trail: 96,
      depth: 120,
      arc: -92,
      bulge: -74,
      perspective: 94,
      slice: -64,
      spin: -52,
    },
    handles: [
      { x: 0.11, y: 0.18 },
      { x: 0.93, y: 0.08 },
      { x: 0.76, y: 0.88 },
      { x: 0.18, y: 0.72 },
    ],
    colors: ["#030303", "#ff4d4d", "#65f0a1", "#9c9f98"],
  },
  glyph: {
    text: "glyphs",
    font: "Arial Black",
    values: {
      fontSize: 166,
      fontWeight: 900,
      tracking: -11,
      italic: 0,
      wave: 24,
      frequency: 3.4,
      twist: -28,
      shear: 34,
      pinch: -18,
      jitter: 15,
      trail: 72,
      depth: 74,
      arc: 28,
      bulge: 18,
      perspective: 38,
      slice: 18,
      spin: -10,
    },
    handles: [
      { x: 0.12, y: 0.24 },
      { x: 0.86, y: 0.18 },
      { x: 0.84, y: 0.74 },
      { x: 0.18, y: 0.82 },
    ],
    letterEdits: {
      1: { x: -12, y: 28, scale: 132, rotate: -24, wave: 58, twist: -44, pinch: 24 },
      3: { x: 18, y: -18, scale: 76, rotate: 36, wave: -42, twist: 66, pinch: -38 },
      5: { x: 8, y: 22, scale: 118, rotate: -18, wave: 36, twist: 22, pinch: 48 },
    },
    colors: ["#050507", "#5a82e8", "#ff2aa8", "#9099a5"],
  },
  vortex: {
    text: "vortex",
    font: "Verdana",
    values: {
      fontSize: 158,
      fontWeight: 900,
      tracking: -10,
      italic: 6,
      wave: 86,
      frequency: 6.2,
      twist: 118,
      shear: -88,
      pinch: 74,
      jitter: 28,
      trail: 112,
      depth: 126,
      arc: 88,
      bulge: 96,
      perspective: -74,
      slice: 42,
      spin: 92,
    },
    handles: [
      { x: 0.16, y: 0.14 },
      { x: 0.9, y: 0.22 },
      { x: 0.72, y: 0.88 },
      { x: 0.1, y: 0.62 },
    ],
    colors: ["#060607", "#f5bf48", "#42d2ff", "#777f87"],
  },
  hwf: {
    text: "net.art",
    font: "Arial Black",
    values: {
      fontSize: 154,
      fontWeight: 900,
      tracking: -12,
      italic: -7,
      wave: 46,
      frequency: 4.8,
      twist: -74,
      shear: 92,
      pinch: -34,
      jitter: 32,
      trail: 78,
      depth: 82,
      arc: -18,
      bulge: -26,
      perspective: 64,
      slice: 68,
      spin: -18,
    },
    handles: [
      { x: 0.11, y: 0.2 },
      { x: 0.9, y: 0.13 },
      { x: 0.82, y: 0.78 },
      { x: 0.12, y: 0.72 },
    ],
    fx: {
      fillMode: "checker",
      strokeMode: "broken",
      textureMode: "photocopy",
      patternScale: 14,
      strokeWidth: 14,
      inlineCut: 62,
      holePunch: 64,
      pixelate: 3,
      roughen: 56,
      glow: 12,
      textureAmount: 78,
      strokeColor: "#efede4",
      overlayDensity: 86,
      lineWork: 92,
      microText: "boot_fail_retry_sequence / data_wave_echo_noise / mirror_loop.action / system.idle_simulated",
      techBoxesToggle: true,
      codeLinesToggle: true,
      browserStripToggle: true,
      badgesToggle: true,
      registrationToggle: true,
      layoutMode: "pack",
      layoutSplit: 43,
      layoutTilt: -6,
      layoutInset: 28,
      plasticShine: 72,
    },
    letterEdits: {
      0: { x: -18, y: 18, scale: 108, rotate: -12, wave: 42, twist: -20, pinch: 18 },
      3: { x: 16, y: -22, scale: 88, rotate: 18, wave: -36, twist: 52, pinch: -18 },
      5: { x: -8, y: 26, scale: 124, rotate: -28, wave: 58, twist: -40, pinch: 28 },
    },
    cellEdits: {
      "1:1": { x: -28, y: 18, scale: 112, twist: -18, bulge: 30 },
      "3:2": { x: 42, y: -26, scale: 84, twist: 46, bulge: -44 },
      "5:3": { x: -24, y: 34, scale: 122, twist: -32, bulge: 26 },
    },
    colors: ["#0a0b09", "#70ff5f", "#f4e76b", "#2b2b28"],
  },
  captcha: {
    text: "nαtεllα",
    font: "Trebuchet MS",
    values: {
      fontSize: 174,
      fontWeight: 900,
      tracking: -20,
      italic: 6,
      wave: 76,
      frequency: 5.9,
      twist: 58,
      shear: -68,
      pinch: 42,
      jitter: 58,
      trail: 86,
      depth: 58,
      arc: 22,
      bulge: 48,
      perspective: -34,
      slice: 38,
      spin: 32,
    },
    handles: [
      { x: 0.13, y: 0.28 },
      { x: 0.86, y: 0.16 },
      { x: 0.9, y: 0.68 },
      { x: 0.09, y: 0.84 },
    ],
    fx: {
      fillMode: "gradient",
      strokeMode: "dotted",
      textureMode: "halftone",
      patternScale: 10,
      strokeWidth: 9,
      inlineCut: 34,
      holePunch: 28,
      pixelate: 2,
      roughen: 38,
      glow: 20,
      textureAmount: 54,
      strokeColor: "#0a0b09",
      overlayDensity: 64,
      lineWork: 112,
      microText: "verification_code / browser_window / captcha_noise / input_mismatch",
      techBoxesToggle: false,
      codeLinesToggle: false,
      browserStripToggle: true,
      badgesToggle: true,
      registrationToggle: true,
      layoutMode: "browser",
      layoutSplit: 58,
      layoutTilt: 4,
      layoutInset: 20,
      plasticShine: 48,
    },
    colors: ["#91ff6b", "#ffd21f", "#101010", "#d8d5bd"],
  },
  terminal: {
    text: "error_log",
    font: "Courier New",
    values: {
      fontSize: 144,
      fontWeight: 900,
      tracking: -14,
      italic: 0,
      wave: 12,
      frequency: 8.8,
      twist: -16,
      shear: 34,
      pinch: -18,
      jitter: 72,
      trail: 116,
      depth: 40,
      arc: 0,
      bulge: -8,
      perspective: 0,
      slice: 102,
      spin: 0,
    },
    handles: [
      { x: 0.08, y: 0.3 },
      { x: 0.9, y: 0.25 },
      { x: 0.86, y: 0.72 },
      { x: 0.13, y: 0.72 },
    ],
    fx: {
      fillMode: "scan",
      strokeMode: "broken",
      textureMode: "thermal",
      patternScale: 8,
      strokeWidth: 4,
      inlineCut: 78,
      holePunch: 86,
      pixelate: 4,
      roughen: 92,
      glow: 32,
      textureAmount: 82,
      strokeColor: "#65f0a1",
      overlayDensity: 104,
      lineWork: 96,
      microText: "fatal_error / buffer_overflow / stdout_noise / retry_sequence",
      techBoxesToggle: true,
      codeLinesToggle: true,
      browserStripToggle: false,
      badgesToggle: false,
      registrationToggle: true,
      layoutMode: "tag",
      layoutSplit: 48,
      layoutTilt: 0,
      layoutInset: 24,
      plasticShine: 0,
    },
    colors: ["#65f0a1", "#5a82e8", "#ff2aa8", "#171a16"],
  },
  label: {
    text: "HWF EDITION",
    font: "Helvetica Neue",
    values: {
      fontSize: 128,
      fontWeight: 850,
      tracking: -2,
      italic: 0,
      wave: -8,
      frequency: 2.4,
      twist: 8,
      shear: 18,
      pinch: -8,
      jitter: 10,
      trail: 28,
      depth: 38,
      arc: 0,
      bulge: 0,
      perspective: 24,
      slice: 0,
      spin: 0,
    },
    handles: [
      { x: 0.12, y: 0.24 },
      { x: 0.88, y: 0.22 },
      { x: 0.9, y: 0.72 },
      { x: 0.12, y: 0.74 },
    ],
    fx: {
      fillMode: "solid",
      strokeMode: "double",
      textureMode: "toner",
      patternScale: 18,
      strokeWidth: 6,
      inlineCut: 12,
      holePunch: 6,
      pixelate: 1,
      roughen: 8,
      glow: 0,
      textureAmount: 38,
      strokeColor: "#efede4",
      overlayDensity: 74,
      lineWork: 48,
      microText: "limited_sequence / object_id: typewarp / fragile_ui / edition_pack",
      techBoxesToggle: true,
      codeLinesToggle: true,
      browserStripToggle: false,
      badgesToggle: true,
      registrationToggle: true,
      layoutMode: "split",
      layoutSplit: 52,
      layoutTilt: -2,
      layoutInset: 22,
      plasticShine: 18,
    },
    colors: ["#efede4", "#5a82e8", "#65f0a1", "#222321"],
  },
};

Object.assign(presets, {
  security: {
    text: "security",
    font: "Arial Black",
    values: { fontSize: 174, fontWeight: 900, tracking: -18, italic: 0, wave: 8, frequency: 5.4, twist: -18, shear: 12, pinch: 22, jitter: 34, trail: 28, depth: 20, arc: 0, bulge: 34, perspective: 10, slice: 18, spin: 0, ripple: 46, blockShift: 22, fisheye: 28, threeDepth: 74, threeBend: 92, threeSkew: 22 },
    handles: [{ x: 0.08, y: 0.24 }, { x: 0.92, y: 0.16 }, { x: 0.9, y: 0.74 }, { x: 0.08, y: 0.82 }],
    fx: { fillMode: "dotbody", fillAlpha: 100, strokeMode: "beads", textureMode: "none", dotBodyMode: "full", threeMode: "signal", dotSize: 19, dotSpacing: 12, dotDropout: 7, dotJitter: 2, patternScale: 20, strokeWidth: 4, strokeOffset: 0, strokeBreak: 6, inlineCut: 0, holePunch: 0, pixelate: 1, roughen: 0, edgeImpulse: 0, edgeClump: 0, edgeDotSize: 16, edgeSpread: 0, edgeBreak: 18, glow: 0, textureAmount: 0, strokeColor: "#efede4", overlayDensity: 64, lineWork: 52, microText: "boot_fail_retry_sequence / data_wave_echo_noise / syntax_loop_active / reconstruction_partial", techBoxesToggle: true, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "security", layoutSplit: 42, layoutTilt: -7, layoutInset: 18, plasticShine: 12 },
    letterEdits: {
      0: { x: -22, y: -28, scale: 116, rotate: -10, wave: 34, twist: 22, pinch: 18, points: { left: { x: -38, y: 8 }, top: { x: 12, y: -30 }, bottom: { x: -8, y: 20 } } },
      1: { x: -8, y: 16, scale: 86, rotate: 8, wave: -28, twist: -34, pinch: -8, points: { top: { x: -8, y: -24 }, right: { x: 26, y: 8 }, inner: { x: -18, y: 12 } } },
      2: { x: 12, y: -18, scale: 104, rotate: -4, wave: 22, twist: 28, pinch: 26, points: { left: { x: -24, y: -8 }, bottom: { x: 10, y: 26 } } },
      3: { x: 22, y: 30, scale: 88, rotate: 12, wave: -22, twist: -38, pinch: 24, points: { right: { x: 42, y: -6 }, inner: { x: -24, y: 20 }, top: { x: 14, y: -18 } } },
      4: { x: -14, y: -8, scale: 120, rotate: -7, wave: 30, twist: 36, pinch: -20, points: { left: { x: -32, y: 4 }, right: { x: 24, y: -12 } } },
      5: { x: 10, y: 38, scale: 82, rotate: 9, wave: -18, twist: -24, pinch: 16, points: { bottom: { x: -18, y: 28 }, inner: { x: 22, y: -16 } } },
      6: { x: 22, y: -26, scale: 112, rotate: 6, wave: 18, twist: 24, pinch: -18, points: { top: { x: 22, y: -34 }, right: { x: 28, y: 18 }, left: { x: -20, y: -6 } } },
      7: { x: -6, y: 18, scale: 92, rotate: -12, wave: 26, twist: -30, pinch: 22, points: { right: { x: 36, y: 8 }, bottom: { x: -18, y: 24 } } },
    },
    colors: ["#d8d8d0", "#5b5b5a", "#efede4", "#1a1918"],
  },
  pcbtag: {
    text: "type key",
    font: "Impact",
    values: { fontSize: 166, fontWeight: 900, tracking: -10, italic: 0, wave: 18, frequency: 7.2, twist: -34, shear: 24, pinch: 18, jitter: 18, trail: 12, depth: 24, arc: -12, bulge: 14, perspective: 18, slice: 38, spin: 0, ripple: 22, blockShift: 56, fisheye: -12 },
    handles: [{ x: 0.1, y: 0.2 }, { x: 0.9, y: 0.22 }, { x: 0.87, y: 0.78 }, { x: 0.12, y: 0.78 }],
    fx: { fillMode: "matrix", fillAlpha: 100, strokeMode: "tube", textureMode: "pcb", patternScale: 11, strokeWidth: 12, inlineCut: 8, holePunch: 18, pixelate: 2, roughen: 20, glow: 26, textureAmount: 98, strokeColor: "#c9ff42", overlayDensity: 42, lineWork: 98, microText: "pcb_trace / signal_pad / verification_code / contact_noise", techBoxesToggle: true, codeLinesToggle: false, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "pcb", layoutSplit: 48, layoutTilt: -3, layoutInset: 26, plasticShine: 80 },
    colors: ["#caff24", "#13a739", "#f0ff57", "#063b22"],
  },
  acrisp: {
    text: "Acrisp grape",
    font: "Arial Black",
    values: { fontSize: 138, fontWeight: 900, tracking: -17, italic: -2, wave: -12, frequency: 2.5, twist: 12, shear: -52, pinch: -28, jitter: 8, trail: 12, depth: 12, arc: -66, bulge: 28, perspective: -24, slice: 0, spin: -8, ripple: 34, blockShift: 0, fisheye: 42 },
    handles: [{ x: 0.06, y: 0.22 }, { x: 0.91, y: 0.1 }, { x: 0.92, y: 0.75 }, { x: 0.07, y: 0.78 }],
    fx: { fillMode: "solid", fillAlpha: 100, strokeMode: "solid", textureMode: "toner", patternScale: 22, strokeWidth: 5, inlineCut: 8, holePunch: 8, pixelate: 1, roughen: 20, glow: 0, textureAmount: 42, strokeColor: "#101010", overlayDensity: 28, lineWork: 62, microText: "a crisp grape once held a meeting / carrots discuss world peace", techBoxesToggle: false, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: false, layoutMode: "poster", layoutSplit: 52, layoutTilt: 2, layoutInset: 16, plasticShine: 0 },
    colors: ["#101010", "#0f0f0f", "#ff1010", "#0b0b0b"],
  },
  paradise: {
    text: "paradise garage",
    font: "Impact",
    values: { fontSize: 148, fontWeight: 900, tracking: -14, italic: 0, wave: 42, frequency: 2.1, twist: 28, shear: -18, pinch: 54, jitter: 12, trail: 16, depth: 8, arc: 30, bulge: 74, perspective: -10, slice: 0, spin: 8, ripple: 62, blockShift: 0, fisheye: 50 },
    handles: [{ x: 0.06, y: 0.18 }, { x: 0.95, y: 0.08 }, { x: 0.92, y: 0.8 }, { x: 0.08, y: 0.84 }],
    fx: { fillMode: "solid", fillAlpha: 100, strokeMode: "solid", textureMode: "toner", patternScale: 18, strokeWidth: 0, inlineCut: 0, holePunch: 8, pixelate: 1, roughen: 34, glow: 0, textureAmount: 34, strokeColor: "#0096d8", overlayDensity: 22, lineWork: 34, microText: "columbus ohio / paradisegarage.com / sticker cutline", techBoxesToggle: false, codeLinesToggle: false, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "free", layoutSplit: 48, layoutTilt: -4, layoutInset: 8, plasticShine: 0 },
    colors: ["#0298d7", "#ff61d4", "#101010", "#dfff00"],
  },
  unfamiliar: {
    text: "UNFAMILIAR CONNECTION",
    font: "Arial Black",
    values: { fontSize: 120, fontWeight: 900, tracking: -12, italic: 0, wave: -18, frequency: 4.4, twist: 14, shear: 40, pinch: -12, jitter: 10, trail: 32, depth: 18, arc: -28, bulge: 22, perspective: 16, slice: 0, spin: -6, ripple: 18, blockShift: 12, fisheye: 12 },
    handles: [{ x: 0.05, y: 0.25 }, { x: 0.94, y: 0.2 }, { x: 0.92, y: 0.78 }, { x: 0.08, y: 0.8 }],
    fx: { fillMode: "solid", fillAlpha: 100, strokeMode: "solid", textureMode: "toner", patternScale: 14, strokeWidth: 5, inlineCut: 0, holePunch: 2, pixelate: 1, roughen: 12, glow: 0, textureAmount: 28, strokeColor: "#101010", overlayDensity: 76, lineWork: 34, microText: "the warm awaken under a silver glow room / heavy half connection / field text overlay", techBoxesToggle: false, codeLinesToggle: true, browserStripToggle: false, badgesToggle: false, registrationToggle: false, layoutMode: "poster", layoutSplit: 48, layoutTilt: 0, layoutInset: 12, plasticShine: 0 },
    colors: ["#ffffff", "#101010", "#ff2aa8", "#111111"],
  },
  dotmatrix: {
    text: "D3D-#",
    font: "Courier New",
    values: { fontSize: 186, fontWeight: 900, tracking: -15, italic: 0, wave: 36, frequency: 5.8, twist: -40, shear: 20, pinch: -18, jitter: 28, trail: 28, depth: 8, arc: 0, bulge: 28, perspective: 0, slice: 16, spin: 0, ripple: 44, blockShift: 42, fisheye: 0 },
    handles: [{ x: 0.08, y: 0.18 }, { x: 0.88, y: 0.22 }, { x: 0.9, y: 0.76 }, { x: 0.08, y: 0.82 }],
    fx: { fillMode: "dots", fillAlpha: 100, strokeMode: "dotted", textureMode: "dotfield", patternScale: 9, strokeWidth: 8, inlineCut: 22, holePunch: 48, pixelate: 3, roughen: 78, glow: 0, textureAmount: 112, strokeColor: "#101010", overlayDensity: 58, lineWork: 104, microText: "only upon a tiny final wire / dot matrix / digital decay", techBoxesToggle: true, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "poster", layoutSplit: 48, layoutTilt: 0, layoutInset: 14, plasticShine: 0 },
    colors: ["#f7dc52", "#101010", "#101010", "#d7d7d2"],
  },
  bubblegum: {
    text: "candytop",
    font: "Trebuchet MS",
    values: { fontSize: 184, fontWeight: 900, tracking: -18, italic: 0, wave: 24, frequency: 2.8, twist: 36, shear: -24, pinch: 38, jitter: 6, trail: 16, depth: 12, arc: 42, bulge: 92, perspective: -18, slice: 0, spin: 16, ripple: 48, blockShift: 0, fisheye: 68 },
    handles: [{ x: 0.08, y: 0.2 }, { x: 0.93, y: 0.2 }, { x: 0.9, y: 0.76 }, { x: 0.07, y: 0.8 }],
    fx: { fillMode: "gradient", fillAlpha: 100, strokeMode: "double", textureMode: "dotfield", patternScale: 18, strokeWidth: 6, inlineCut: 0, holePunch: 8, pixelate: 1, roughen: 22, glow: 0, textureAmount: 52, strokeColor: "#101010", overlayDensity: 52, lineWork: 60, microText: "bubblegum beats bouncing / 0486930485225801 / card type", techBoxesToggle: true, codeLinesToggle: false, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "poster", layoutSplit: 52, layoutTilt: 1, layoutInset: 12, plasticShine: 0 },
    colors: ["#ff73cf", "#2031ff", "#101010", "#d7d7d2"],
  },
  worktime: {
    text: "Work Time",
    font: "Impact",
    values: { fontSize: 178, fontWeight: 900, tracking: -12, italic: 0, wave: 30, frequency: 3.9, twist: -62, shear: 36, pinch: 18, jitter: 24, trail: 22, depth: 12, arc: -18, bulge: 68, perspective: 20, slice: 24, spin: -12, ripple: 54, blockShift: 34, fisheye: 36 },
    handles: [{ x: 0.05, y: 0.18 }, { x: 0.95, y: 0.18 }, { x: 0.9, y: 0.82 }, { x: 0.1, y: 0.78 }],
    fx: { fillMode: "matrix", fillAlpha: 100, strokeMode: "broken", textureMode: "pcb", patternScale: 10, strokeWidth: 7, inlineCut: 16, holePunch: 28, pixelate: 2, roughen: 64, glow: 12, textureAmount: 100, strokeColor: "#101010", overlayDensity: 66, lineWork: 92, microText: "9:00-18:00 work time / system boot / output pipe", techBoxesToggle: true, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "poster", layoutSplit: 56, layoutTilt: -1, layoutInset: 16, plasticShine: 0 },
    colors: ["#101010", "#8dff45", "#101010", "#8dff45"],
  },
  newaesthetic: {
    text: "NEW AESTHETIC",
    font: "Georgia",
    values: { fontSize: 152, fontWeight: 900, tracking: -16, italic: 0, wave: 52, frequency: 4.8, twist: 80, shear: -42, pinch: -28, jitter: 20, trail: 44, depth: 18, arc: 16, bulge: 44, perspective: -28, slice: -32, spin: 10, ripple: 70, blockShift: 28, fisheye: 22 },
    handles: [{ x: 0.03, y: 0.24 }, { x: 0.92, y: 0.11 }, { x: 0.96, y: 0.79 }, { x: 0.08, y: 0.86 }],
    fx: { fillMode: "solid", fillAlpha: 100, strokeMode: "double", textureMode: "photocopy", patternScale: 16, strokeWidth: 8, inlineCut: 10, holePunch: 18, pixelate: 1, roughen: 92, glow: 0, textureAmount: 86, strokeColor: "#101010", overlayDensity: 92, lineWork: 78, microText: "description / error message / harmful / no static / digital decay", techBoxesToggle: true, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "poster", layoutSplit: 48, layoutTilt: 0, layoutInset: 14, plasticShine: 0 },
    colors: ["#7fff36", "#101010", "#101010", "#efede4"],
  },
  datadecay: {
    text: "DATA DECAY",
    font: "Courier New",
    values: { fontSize: 166, fontWeight: 900, tracking: -18, italic: 0, wave: -28, frequency: 7.8, twist: 104, shear: 18, pinch: -44, jitter: 54, trail: 70, depth: 24, arc: 0, bulge: -18, perspective: 18, slice: 72, spin: 0, ripple: 86, blockShift: 64, fisheye: -18 },
    handles: [{ x: 0.08, y: 0.18 }, { x: 0.89, y: 0.16 }, { x: 0.93, y: 0.82 }, { x: 0.1, y: 0.8 }],
    fx: { fillMode: "dots", fillAlpha: 92, strokeMode: "dotted", textureMode: "pixelgrid", patternScale: 7, strokeWidth: 11, inlineCut: 28, holePunch: 86, pixelate: 4, roughen: 112, edgeImpulse: 110, edgeClump: 82, edgeDotSize: 15, edgeSpread: 36, edgeBreak: 58, glow: 0, textureAmount: 120, strokeColor: "#101010", overlayDensity: 108, lineWork: 114, microText: "data loss / retry / failed reflection / unstable sequence", techBoxesToggle: true, codeLinesToggle: true, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "security", layoutSplit: 46, layoutTilt: 4, layoutInset: 18, plasticShine: 4 },
    colors: ["#efede4", "#101010", "#bdbdb8", "#191919"],
  },
  signalid: {
    text: "SIGNAL ID",
    font: "Arial Black",
    values: { fontSize: 176, fontWeight: 900, tracking: -13, italic: 0, wave: 16, frequency: 6.2, twist: -42, shear: 52, pinch: 28, jitter: 12, trail: 36, depth: 36, arc: -38, bulge: 20, perspective: 34, slice: 44, spin: -18, ripple: 34, blockShift: 72, fisheye: 8 },
    handles: [{ x: 0.09, y: 0.18 }, { x: 0.96, y: 0.25 }, { x: 0.86, y: 0.82 }, { x: 0.04, y: 0.78 }],
    fx: { fillMode: "scan", fillAlpha: 86, strokeMode: "tube", textureMode: "barcode", patternScale: 13, strokeWidth: 9, inlineCut: 24, holePunch: 42, pixelate: 2, roughen: 56, glow: 24, textureAmount: 86, strokeColor: "#73f1ff", overlayDensity: 72, lineWork: 96, microText: "signal window / verification id / net art strip / phase 6A", techBoxesToggle: true, codeLinesToggle: false, browserStripToggle: true, badgesToggle: true, registrationToggle: true, layoutMode: "browser", layoutSplit: 50, layoutTilt: -4, layoutInset: 20, plasticShine: 32 },
    colors: ["#101010", "#ff4ed2", "#73f1ff", "#e7e0cd"],
  },
  acidlabel: {
    text: "ACID LABEL",
    font: "Verdana",
    values: { fontSize: 164, fontWeight: 900, tracking: -20, italic: 0, wave: 74, frequency: 2.4, twist: 38, shear: -20, pinch: 66, jitter: 8, trail: 18, depth: 16, arc: 54, bulge: 100, perspective: -20, slice: 0, spin: 20, ripple: 82, blockShift: 10, fisheye: 82 },
    handles: [{ x: 0.04, y: 0.2 }, { x: 0.92, y: 0.08 }, { x: 0.96, y: 0.8 }, { x: 0.09, y: 0.9 }],
    fx: { fillMode: "solid", fillAlpha: 100, strokeMode: "solid", textureMode: "glue", patternScale: 24, strokeWidth: 0, inlineCut: 0, holePunch: 4, pixelate: 1, roughen: 40, glow: 0, textureAmount: 44, strokeColor: "#101010", overlayDensity: 28, lineWork: 36, microText: "paradise garage / warped sticker / sides pulled by shape", techBoxesToggle: false, codeLinesToggle: false, browserStripToggle: false, badgesToggle: true, registrationToggle: true, layoutMode: "free", layoutSplit: 48, layoutTilt: -6, layoutInset: 10, plasticShine: 0 },
    colors: ["#1096cf", "#ff7a30", "#101010", "#dfff00"],
  },
});

presets.flatsecurity = {
  text: "security",
  font: "Arial Black",
  values: {
    fontSize: 166,
    fontWeight: 900,
    tracking: -10,
    italic: 0,
    wave: 0,
    frequency: 2,
    twist: 0,
    shear: 0,
    pinch: 0,
    jitter: 0,
    trail: 0,
    depth: 0,
    arc: 0,
    bulge: 0,
    perspective: 0,
    slice: 0,
    spin: 0,
    ripple: 0,
    blockShift: 0,
    fisheye: 0,
    vectorPull: 0,
    orbitWarp: 0,
    tunnelWarp: 0,
    fanWarp: 0,
  },
  handles: [{ x: 0.08, y: 0.22 }, { x: 0.92, y: 0.22 }, { x: 0.92, y: 0.78 }, { x: 0.08, y: 0.78 }],
  fx: {
    fillMode: "dotbody",
    fillAlpha: 100,
    strokeMode: "beads",
    textureMode: "none",
    dotBodyMode: "full",
    dotSize: 18,
    dotSpacing: 12,
    dotDropout: 4,
    dotJitter: 1,
    patternScale: 20,
    strokeWidth: 3,
    strokeOffset: 0,
    strokeBreak: 2,
    inlineCut: 0,
    holePunch: 0,
    pixelate: 1,
    roughen: 0,
    edgeImpulse: 0,
    edgeClump: 0,
    edgeDotSize: 14,
    edgeSpread: 0,
    edgeBreak: 18,
    glow: 0,
    textureAmount: 0,
    strokeColor: "#efede4",
    overlayDensity: 44,
    lineWork: 42,
    microText: "boot_fail_retry_sequence / data_wave_echo_noise / syntax_loop_active / mirror_reflection_unstable",
    techBoxesToggle: true,
    codeLinesToggle: true,
    browserStripToggle: false,
    badgesToggle: false,
    registrationToggle: true,
    layoutMode: "security",
    layoutSplit: 42,
    layoutTilt: 0,
    layoutInset: 18,
    plasticShine: 0,
  },
  letterEdits: {},
  cellEdits: {},
  colors: ["#efede4", "#6e6e69", "#efede4", "#1a1918"],
};

function generatedLetterEdits(index) {
  const s = index % 2 ? -1 : 1;
  const a = 10 + (index % 5) * 7;
  return {
    0: { x: -18 * s, y: (index % 3) * 6 - 8, scale: 108 + (index % 4) * 8, rotate: -12 * s, wave: 20 * s, twist: 28 * s, pinch: 18 - (index % 4) * 8, points: normalizeGlyphPoints({ left: { x: -a * s, y: 8 }, top: { x: 12 * s, y: -a }, inner: { x: -8 * s, y: a * 0.5 } }) },
    2: { x: 14 * s, y: -10 + (index % 4) * 5, scale: 88 + (index % 6) * 7, rotate: 18 * s, wave: -24 * s, twist: -34 * s, pinch: -20, points: normalizeGlyphPoints({ right: { x: a * s, y: -8 }, bottom: { x: -10 * s, y: a }, center: { x: 12 * s, y: -10 } }) },
    5: { x: 22 * s, y: 8 * s, scale: 116 - (index % 5) * 5, rotate: -22 * s, wave: 34 * s, twist: 42 * s, pinch: 26, points: normalizeGlyphPoints({ top: { x: 18 * s, y: -a }, right: { x: a, y: 14 * s }, inner: { x: -14 * s, y: 12 } }) },
  };
}

function generatedCellEdits(index) {
  const s = index % 2 ? -1 : 1;
  return {
    [cellKey(index % CELL_COLS, (index + 1) % CELL_ROWS)]: { x: 42 * s, y: -30 + (index % 4) * 20, scale: 88 + (index % 3) * 18, twist: 42 * s, bulge: -28 * s },
    [cellKey((index + 3) % CELL_COLS, (index + 3) % CELL_ROWS)]: { x: -34 * s, y: 28 - (index % 5) * 11, scale: 118 - (index % 4) * 9, twist: -54 * s, bulge: 36 * s },
  };
}

extraWarpSeeds.forEach(([name, label, text], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = extraWarpPalettes[index % extraWarpPalettes.length];
  const securityLike = index < 8 || name.startsWith("rupture");
  const posterLike = name.startsWith("poster") || name.startsWith("widebend");
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Courier New", "Trebuchet MS", "Georgia"][index % 5],
    values: {
      fontSize: 122 + (index % 7) * 9,
      fontWeight: 900,
      tracking: -22 + (index % 6) * 3,
      italic: s * (index % 4),
      wave: s * (24 + (index % 6) * 12),
      frequency: Number((2.1 + (index % 7) * 0.8).toFixed(1)),
      twist: s * (34 + (index % 8) * 13),
      shear: -s * (18 + (index % 7) * 11),
      pinch: s * (-46 + (index % 9) * 12),
      jitter: 12 + (index % 8) * 8,
      trail: 12 + (index % 7) * 13,
      depth: 12 + (index % 6) * 16,
      arc: s * (-68 + (index % 10) * 14),
      bulge: -s * (24 + (index % 7) * 15),
      perspective: s * (-38 + (index % 8) * 12),
      slice: s * (index % 2 ? 62 : 22),
      spin: s * (index % 5) * 7,
      ripple: s * (28 + (index % 7) * 10),
      blockShift: (index % 3) * 26,
      fisheye: -s * (18 + (index % 6) * 12),
    },
    handles: [
      { x: 0.05 + (index % 3) * 0.025, y: 0.17 + (index % 4) * 0.025 },
      { x: 0.9 + (index % 4) * 0.018, y: 0.13 + (index % 5) * 0.02 },
      { x: 0.94 - (index % 3) * 0.024, y: 0.78 + (index % 4) * 0.025 },
      { x: 0.07 + (index % 5) * 0.018, y: 0.82 - (index % 3) * 0.03 },
    ],
    fx: {
      fillMode: securityLike && index % 3 === 0 ? "dotbody" : ["solid", "dots", "matrix", "scan", "gradient"][index % 5],
      fillAlpha: 88 + (index % 4) * 4,
      strokeMode: ["dotted", "broken", "tube", "double"][index % 4],
      textureMode: securityLike ? "security" : ["dotfield", "pixelgrid", "photocopy", "pcb", "toner"][index % 5],
      dotBodyMode: index % 2 ? "mixed" : "full",
      dotSize: 14 + (index % 5) * 2,
      dotSpacing: 10 + (index % 4) * 2,
      dotDropout: securityLike ? 6 + (index % 5) * 4 : 10 + (index % 7) * 5,
      dotJitter: 1 + (index % 5),
      patternScale: 7 + (index % 8) * 2,
      strokeWidth: 4 + (index % 6) * 3,
      inlineCut: securityLike ? 20 + (index % 5) * 8 : (index % 4) * 7,
      holePunch: securityLike ? 44 + (index % 6) * 11 : 8 + (index % 5) * 9,
      pixelate: [1, 1, 2, 3, 4][index % 5],
      roughen: 36 + (index % 8) * 10,
      edgeImpulse: 76 + (index % 7) * 8,
      edgeClump: 58 + (index % 6) * 7,
      edgeDotSize: 11 + (index % 7) * 3,
      edgeSpread: 12 + (index % 7) * 6,
      edgeBreak: 18 + (index % 7) * 9,
      glow: index % 6 === 0 ? 14 : 0,
      textureAmount: 64 + (index % 7) * 8,
      strokeColor: palette[2],
      overlayDensity: posterLike ? 78 : 42 + (index % 6) * 10,
      lineWork: securityLike ? 92 : 38 + (index % 7) * 9,
      microText: "boot_fail_retry_sequence / data_wave_echo_noise / mirror_reflection_unstable / impulse_leaves_edge",
      techBoxesToggle: securityLike || index % 3 === 0,
      codeLinesToggle: securityLike || posterLike,
      browserStripToggle: index % 5 === 0,
      badgesToggle: true,
      registrationToggle: securityLike || index % 2 === 0,
      layoutMode: securityLike ? "security" : posterLike ? "poster" : ["free", "tag", "browser", "split", "pcb", "vhs", "cassette", "floppy", "terminal", "teletext"][index % 10],
      layoutSplit: 38 + (index % 7) * 5,
      layoutTilt: s * (2 + (index % 5)),
      layoutInset: 12 + (index % 7) * 6,
      plasticShine: index % 4 === 0 ? 28 : 0,
    },
    letterEdits: generatedLetterEdits(index),
    cellEdits: generatedCellEdits(index),
    colors: palette,
  };
  presetLabels[name] = label;
});

function readableLetterEdits(index) {
  const s = index % 2 ? -1 : 1;
  return {
    0: { x: -10 * s, y: -18 + (index % 3) * 8, scale: 104, rotate: -5 * s, wave: 12 * s, twist: 18 * s, pinch: 8, points: normalizeGlyphPoints({ top: { x: 8 * s, y: -16 }, left: { x: -14 * s, y: 4 } }) },
    2: { x: 10 * s, y: 14 - (index % 4) * 7, scale: 94 + (index % 3) * 6, rotate: 6 * s, wave: -12 * s, twist: -16 * s, pinch: -6, points: normalizeGlyphPoints({ right: { x: 18 * s, y: -4 }, bottom: { x: -8 * s, y: 14 } }) },
    4: { x: 14 * s, y: -10 + (index % 5) * 5, scale: 100, rotate: -8 * s, wave: 16 * s, twist: 20 * s, pinch: 10, points: normalizeGlyphPoints({ inner: { x: -10 * s, y: 10 }, top: { x: 12 * s, y: -12 } }) },
  };
}

readableImpulseSeeds.forEach(([name, label, text], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = [
    ["#101010", "#5a82e8", "#7ea0ff", "#969ea9"],
    ["#efede4", "#101010", "#ffffff", "#1b1a19"],
    ["#101010", "#ff2aa8", "#65f0a1", "#d7d1bf"],
    ["#0b0c0a", "#71a1ff", "#9db8ff", "#8c939c"],
  ][index % 4];
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Trebuchet MS", "Verdana"][index % 4],
    values: {
      fontSize: 138 + (index % 5) * 8,
      fontWeight: 900,
      tracking: -12 + (index % 4) * 2,
      italic: s * (index % 3),
      wave: s * (8 + (index % 4) * 5),
      frequency: Number((1.8 + (index % 5) * 0.55).toFixed(1)),
      twist: s * (12 + (index % 6) * 8),
      shear: -s * (16 + (index % 5) * 7),
      pinch: s * (-12 + (index % 5) * 7),
      jitter: 4 + (index % 5) * 4,
      trail: 8 + (index % 4) * 8,
      depth: 16 + (index % 5) * 10,
      arc: s * (-26 + (index % 6) * 9),
      bulge: s * (8 + (index % 5) * 8),
      perspective: s * (22 + (index % 4) * 10),
      slice: s * (index % 3) * 10,
      spin: s * (index % 4) * 5,
      ripple: s * (10 + (index % 4) * 7),
      blockShift: (index % 3) * 12,
      fisheye: s * (8 + (index % 4) * 9),
      vectorPull: s * (34 + (index % 6) * 14),
      orbitWarp: s * (12 + (index % 5) * 12),
      tunnelWarp: s * (18 + (index % 4) * 18),
      fanWarp: -s * (12 + (index % 5) * 9),
    },
    handles: [
      { x: 0.08, y: 0.22 + (index % 3) * 0.02 },
      { x: 0.91, y: 0.16 + (index % 4) * 0.02 },
      { x: 0.9, y: 0.76 - (index % 3) * 0.02 },
      { x: 0.1, y: 0.82 - (index % 4) * 0.015 },
    ],
    fx: {
      fillMode: index % 5 === 0 ? "transparent" : "solid",
      fillAlpha: index % 5 === 0 ? 0 : 100,
      strokeMode: ["solid", "beads", "ribbon", "boxed", "double"][index % 5],
      textureMode: ["none", "security", "dotfield", "toner"][index % 4],
      patternScale: 12 + (index % 5) * 3,
      strokeWidth: 4 + (index % 4) * 3,
      strokeOffset: index % 5,
      strokeBreak: 8 + (index % 5) * 10,
      inlineCut: index % 3 ? 0 : 12,
      holePunch: index % 4 ? 6 : 18,
      pixelate: index % 6 === 0 ? 2 : 1,
      roughen: 10 + (index % 5) * 8,
      edgeImpulse: 28 + (index % 5) * 12,
      edgeClump: 12 + (index % 4) * 10,
      edgeDotSize: 7 + (index % 5) * 2,
      edgeSpread: 8 + (index % 5) * 7,
      edgeBreak: 18 + (index % 4) * 9,
      glow: index % 6 === 1 ? 10 : 0,
      textureAmount: 18 + (index % 5) * 10,
      strokeColor: palette[2],
      overlayDensity: 22 + (index % 5) * 8,
      lineWork: 28 + (index % 6) * 8,
      microText: "readable impulse / vector pull / clean contour / edge memory",
      techBoxesToggle: index % 3 === 0,
      codeLinesToggle: index % 2 === 0,
      browserStripToggle: false,
      badgesToggle: index % 4 === 0,
      registrationToggle: index % 2 === 1,
      layoutMode: ["free", "tag", "security", "browser", "receipt", "xerox", "arcade", "minidisc"][index % 8],
      layoutSplit: 42 + (index % 4) * 5,
      layoutTilt: s * (1 + (index % 4)),
      layoutInset: 12 + (index % 5) * 5,
      plasticShine: index % 4 === 0 ? 18 : 0,
    },
    letterEdits: readableLetterEdits(index),
    cellEdits: index % 3 === 0 ? generatedCellEdits(index) : {},
    colors: palette,
  };
  presetLabels[name] = label;
});

electricPresetSeeds.forEach(([name, label, text, mode, threeMode], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = [
    ["#050607", "#24b7ff", "#aef6ff", "#101315"],
    ["#10120d", "#c8ff33", "#68f0a1", "#153821"],
    ["#0a0809", "#ff2aa8", "#f7f0de", "#171217"],
    ["#efede4", "#101010", "#59e8ff", "#1b1c1c"],
  ][index % 4];
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Courier New", "Trebuchet MS"][index % 4],
    values: {
      fontSize: 136 + (index % 5) * 10,
      fontWeight: 900,
      tracking: -14 + (index % 4) * 2,
      italic: s * (index % 4),
      wave: s * (12 + (index % 5) * 7),
      frequency: Number((2.4 + (index % 5) * 0.9).toFixed(1)),
      twist: s * (18 + (index % 6) * 11),
      shear: -s * (18 + (index % 5) * 10),
      pinch: s * (-18 + (index % 6) * 8),
      jitter: 8 + (index % 5) * 6,
      trail: 20 + (index % 5) * 14,
      depth: 22 + (index % 6) * 14,
      arc: s * (-34 + (index % 6) * 12),
      bulge: s * (12 + (index % 5) * 12),
      perspective: s * (18 + (index % 4) * 12),
      slice: mode === "overload" ? 60 : s * (index % 3) * 12,
      spin: s * (index % 4) * 6,
      ripple: s * (18 + (index % 5) * 10),
      blockShift: mode === "overload" ? 42 : (index % 3) * 12,
      fisheye: s * (8 + (index % 4) * 10),
      vectorPull: mode === "magnetic" ? 96 : s * (24 + (index % 6) * 10),
      orbitWarp: mode === "magnetic" ? 84 : s * (index % 5) * 14,
      tunnelWarp: mode === "current" ? 70 : s * (index % 4) * 12,
      fanWarp: mode === "scope" ? 58 : -s * (index % 5) * 10,
      threeDepth: 70 + (index % 5) * 18,
      threeBend: s * (48 + (index % 6) * 16),
      threeSkew: -s * (28 + (index % 5) * 12),
    },
    handles: [
      { x: 0.07, y: 0.2 + (index % 3) * 0.025 },
      { x: 0.92, y: 0.14 + (index % 4) * 0.02 },
      { x: 0.91, y: 0.77 - (index % 3) * 0.02 },
      { x: 0.09, y: 0.82 - (index % 4) * 0.015 },
    ],
    fx: {
      fillMode: mode === "neon" || mode === "current" ? "transparent" : mode === "pcb" ? "matrix" : "scan",
      fillAlpha: mode === "neon" || mode === "current" ? 0 : 92,
      strokeMode: mode === "static" ? "beads" : mode === "pcb" ? "tube" : "ribbon",
      strokeAlign: "outside",
      textureMode: mode === "pcb" ? "pcb" : mode === "overload" ? "barcode" : "security",
      dotBodyMode: "mixed",
      threeMode,
      patternScale: 10 + (index % 5) * 3,
      strokeWidth: 5 + (index % 5) * 3,
      strokeOffset: index % 4,
      outlineLayers: mode === "neon" ? 2 : 1,
      outlineGap: 4 + (index % 3) * 3,
      strokeBreak: mode === "short" || mode === "overload" ? 56 : 10 + (index % 4) * 12,
      inlineCut: mode === "short" ? 28 : 4 + (index % 3) * 8,
      holePunch: mode === "short" ? 54 : 8 + (index % 5) * 8,
      pixelate: mode === "overload" || mode === "pcb" ? 3 : 1,
      roughen: mode === "short" ? 82 : 22 + (index % 5) * 9,
      edgeImpulse: mode === "arcs" || mode === "short" ? 120 : 42 + (index % 5) * 10,
      edgeClump: mode === "static" ? 76 : 18 + (index % 4) * 12,
      edgeDotSize: 10 + (index % 5) * 3,
      edgeSpread: 14 + (index % 5) * 10,
      edgeBreak: 18 + (index % 5) * 9,
      glow: mode === "neon" || mode === "current" ? 40 : 10,
      textureAmount: 60 + (index % 5) * 10,
      strokeColor: palette[2],
      overlayDensity: mode === "pcb" || mode === "polarity" ? 62 : 24 + (index % 5) * 8,
      lineWork: mode === "pcb" || mode === "circuit" ? 94 : 28 + (index % 5) * 10,
      microText: "voltage_arc / current_flow / gnd_vcc / signal_overload / capacitor_discharge",
      techBoxesToggle: mode === "pcb" || mode === "polarity",
      codeLinesToggle: mode === "pcb" || mode === "scope",
      browserStripToggle: mode === "scope",
      badgesToggle: mode === "pcb" || mode === "polarity",
      registrationToggle: true,
      layoutMode: mode === "pcb" ? "pcb" : mode === "polarity" ? "tag" : "free",
      layoutSplit: 48,
      layoutTilt: s * (1 + (index % 4)),
      layoutInset: 14 + (index % 5) * 4,
      plasticShine: mode === "pcb" ? 52 : 0,
      electricMode: mode,
      electricVoltage: mode === "short" || mode === "arcs" || mode === "full" ? 118 : 72 + (index % 5) * 8,
      electricCurrent: mode === "current" || mode === "hum" || mode === "full" ? 110 : 54 + (index % 5) * 9,
      electricFrequency: 5 + (index % 7) * 1.2,
      electricStatic: mode === "static" || mode === "full" ? 104 : 18 + (index % 5) * 11,
      electricArcs: mode === "arcs" || mode === "short" || mode === "full" ? 12 : 3 + (index % 5),
      electricTraces: mode === "circuit" || mode === "pcb" || mode === "full" ? 108 : 18 + (index % 5) * 10,
      electricNeon: mode === "neon" || mode === "current" || mode === "full" ? 112 : 22 + (index % 5) * 8,
      electricOverload: mode === "overload" || mode === "short" || mode === "full" ? 98 : 12 + (index % 5) * 8,
    },
    letterEdits: readableLetterEdits(index + 3),
    cellEdits: mode === "pcb" || mode === "overload" ? generatedCellEdits(index + 4) : {},
    colors: palette,
  };
  presetLabels[name] = label;
});

retroFormatSeeds.forEach(([name, label, text, layoutMode, filterMode], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = [
    ["#efede4", "#101010", "#65f0a1", "#141613"],
    ["#101010", "#ff2aa8", "#42d2ff", "#d8d6cb"],
    ["#0b0c0a", "#cfff31", "#f5ff7a", "#18251b"],
    ["#101010", "#f5bf48", "#efede4", "#242220"],
  ][index % 4];
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Courier New", "Trebuchet MS"][index % 4],
    values: {
      fontSize: 122 + (index % 5) * 11,
      fontWeight: 900,
      tracking: -16 + (index % 6) * 3,
      italic: s * (index % 4),
      wave: s * (8 + (index % 5) * 9),
      frequency: Number((2 + (index % 6) * 0.7).toFixed(1)),
      twist: s * (10 + (index % 6) * 8),
      shear: -s * (18 + (index % 5) * 7),
      pinch: s * (-8 + (index % 5) * 6),
      jitter: 8 + (index % 5) * 6,
      trail: 8 + (index % 5) * 10,
      depth: 12 + (index % 5) * 10,
      arc: s * (-18 + (index % 6) * 8),
      bulge: s * (6 + (index % 5) * 7),
      perspective: s * (12 + (index % 5) * 8),
      slice: filterMode === "crt" || filterMode === "chromatic" ? 28 : s * (index % 3) * 8,
      spin: s * (index % 3) * 5,
      ripple: s * (8 + (index % 4) * 8),
      blockShift: filterMode === "threshold" ? 24 : (index % 3) * 9,
      fisheye: layoutMode === "arcade" || layoutMode === "terminal" ? 28 : s * (index % 4) * 7,
      vectorPull: s * (14 + (index % 5) * 10),
      orbitWarp: s * (index % 4) * 10,
      tunnelWarp: layoutMode === "minidisc" ? 52 : s * (index % 4) * 9,
      fanWarp: -s * (index % 5) * 8,
    },
    handles: [
      { x: 0.08, y: 0.18 + (index % 3) * 0.02 },
      { x: 0.91, y: 0.15 + (index % 4) * 0.018 },
      { x: 0.9, y: 0.78 - (index % 3) * 0.02 },
      { x: 0.09, y: 0.82 - (index % 4) * 0.016 },
    ],
    fx: {
      fillMode: ["solid", "scan", "gradient", "dots"][index % 4],
      fillAlpha: 92,
      strokeMode: ["solid", "double", "tube", "broken", "ribbon"][index % 5],
      strokeAlign: "outside",
      textureMode: ["toner", "thermal", "barcode", "pixelgrid", "photocopy"][index % 5],
      filterMode,
      dotBodyMode: "mixed",
      patternScale: 10 + (index % 5) * 3,
      strokeWidth: 3 + (index % 5) * 3,
      strokeOffset: index % 4,
      outlineLayers: index % 4 === 0 ? 2 : 1,
      outlineGap: 4 + (index % 3) * 2,
      strokeBreak: 10 + (index % 5) * 12,
      inlineCut: index % 3 === 0 ? 14 : 0,
      holePunch: index % 4 === 0 ? 24 : 8,
      pixelate: ["teletext", "arcade", "floppy"].includes(layoutMode) ? 3 : 1,
      roughen: 18 + (index % 5) * 9,
      edgeImpulse: 18 + (index % 5) * 10,
      edgeClump: 10 + (index % 4) * 8,
      edgeDotSize: 8 + (index % 5) * 2,
      edgeSpread: 8 + (index % 4) * 7,
      edgeBreak: 20 + (index % 5) * 8,
      glow: filterMode === "bloom" || filterMode === "chromatic" ? 20 : 0,
      textureAmount: 36 + (index % 5) * 12,
      filterAmount: filterMode === "none" ? 0 : 58 + (index % 5) * 12,
      filterBlur: filterMode === "bloom" ? 8 : index % 3,
      filterContrast: filterMode === "threshold" || filterMode === "xerox" ? 180 : 112 + (index % 4) * 14,
      filterFeedback: filterMode === "crt" || filterMode === "chromatic" ? 36 : 0,
      strokeColor: palette[2],
      overlayDensity: 32 + (index % 5) * 10,
      lineWork: 34 + (index % 6) * 10,
      microText: "tracking_error / thermal_head / sync_loss / retro_format / tape_noise",
      techBoxesToggle: ["terminal", "floppy", "teletext"].includes(layoutMode),
      codeLinesToggle: layoutMode === "terminal" || layoutMode === "receipt",
      browserStripToggle: layoutMode === "vhs",
      badgesToggle: true,
      registrationToggle: index % 2 === 0,
      layoutMode,
      layoutSplit: 42 + (index % 5) * 5,
      layoutTilt: s * (1 + (index % 4)),
      layoutInset: 12 + (index % 5) * 6,
      plasticShine: ["minidisc", "vhs", "floppy"].includes(layoutMode) ? 44 : 0,
    },
    letterEdits: index % 2 ? readableLetterEdits(index) : {},
    cellEdits: index % 3 === 0 ? generatedCellEdits(index) : {},
    colors: palette,
  };
  presetLabels[name] = label;
});

monoImpulseSeeds.forEach(([name, label, text, impulseMode], index) => {
  const s = index % 2 ? -1 : 1;
  const readable = 86 - (index % 4) * 6;
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Courier New", "Trebuchet MS"][index % 4],
    values: {
      fontSize: 132 + (index % 4) * 10,
      fontWeight: 900,
      tracking: -12 + (index % 5) * 3,
      italic: s * (index % 3),
      wave: s * (4 + (index % 4) * 5),
      frequency: Number((2.2 + (index % 5) * 0.55).toFixed(1)),
      twist: s * (6 + (index % 5) * 5),
      shear: -s * (8 + (index % 4) * 6),
      pinch: s * (index % 3) * 5,
      jitter: 3 + (index % 5) * 4,
      trail: 0,
      depth: 8 + (index % 4) * 7,
      arc: s * (index % 4) * 5,
      bulge: s * (3 + (index % 3) * 5),
      perspective: s * (index % 5) * 4,
      slice: impulseMode === "mono" || impulseMode === "full" ? 10 + (index % 4) * 4 : 0,
      spin: s * (index % 3) * 2,
      ripple: s * (index % 4) * 5,
      blockShift: impulseMode === "mono" ? 8 + (index % 3) * 6 : 0,
      fisheye: 0,
      vectorPull: s * (8 + (index % 4) * 7),
      orbitWarp: s * (index % 3) * 4,
      tunnelWarp: 0,
      fanWarp: -s * (index % 3) * 5,
    },
    handles: [
      { x: 0.08, y: 0.2 + (index % 3) * 0.018 },
      { x: 0.92, y: 0.18 + (index % 4) * 0.012 },
      { x: 0.91, y: 0.78 - (index % 4) * 0.012 },
      { x: 0.09, y: 0.8 - (index % 3) * 0.018 },
    ],
    fx: {
      fillMode: "solid",
      fillAlpha: 100,
      strokeMode: index % 3 === 0 ? "solid" : "broken",
      strokeAlign: "outside",
      textureMode: index % 2 ? "toner" : "none",
      filterMode: "none",
      dotBodyMode: "mixed",
      patternScale: 10 + (index % 4) * 3,
      strokeWidth: 2 + (index % 4),
      strokeOffset: 0,
      outlineLayers: index % 5 === 0 ? 2 : 1,
      outlineGap: 4,
      strokeBreak: 4 + (index % 4) * 6,
      inlineCut: index % 4 === 0 ? 8 : 0,
      holePunch: index % 5 === 0 ? 12 : 0,
      pixelate: impulseMode === "mono" ? 2 : 1,
      roughen: 10 + (index % 5) * 5,
      edgeImpulse: 0,
      edgeClump: 0,
      edgeDotSize: 10,
      edgeSpread: 24,
      edgeBreak: 34,
      glow: 0,
      textureAmount: 18 + (index % 5) * 8,
      filterAmount: 0,
      filterBlur: 0,
      filterContrast: 100,
      filterFeedback: 0,
      strokeColor: "#ffffff",
      overlayDensity: 0,
      lineWork: 0,
      microText: "signal_lock / impulse_boot / phase_jump / one_bit_engine / current_field",
      techBoxesToggle: false,
      codeLinesToggle: false,
      browserStripToggle: false,
      badgesToggle: false,
      registrationToggle: false,
      layoutMode: "free",
      layoutSplit: 48,
      layoutTilt: s * (index % 3),
      layoutInset: 14,
      plasticShine: 0,
      electricMode: "off",
      electricVoltage: 0,
      electricCurrent: 0,
      electricFrequency: 6,
      electricStatic: 0,
      electricArcs: 0,
      electricTraces: 0,
      electricNeon: 0,
      electricOverload: 0,
      impulseMode,
      impulseField: impulseMode === "mono" ? 38 : 78 + (index % 5) * 8,
      impulseBend: 58 + (index % 5) * 8,
      impulseBit: impulseMode === "field" ? 68 : 88 + (index % 4) * 7,
      impulseSparks: impulseMode === "spark" || impulseMode === "full" ? 70 + (index % 4) * 8 : 18 + (index % 3) * 10,
      impulseJump: impulseMode === "mono" || impulseMode === "full" ? 62 + (index % 5) * 8 : 24 + (index % 4) * 6,
      impulseDebris: impulseMode === "spark" || impulseMode === "full" ? 62 + (index % 5) * 7 : 28 + (index % 4) * 7,
      impulseTopo: impulseMode === "contour" || impulseMode === "full" ? 76 + (index % 4) * 8 : 34 + (index % 3) * 8,
      impulseBoot: impulseMode === "mono" || impulseMode === "full" ? 44 + (index % 4) * 8 : 0,
      impulseReadability: readable,
      impulseRays: impulseMode === "spark" || impulseMode === "full" ? 54 + (index % 5) * 8 : 12 + (index % 4) * 9,
      impulseRings: impulseMode === "contour" || impulseMode === "full" ? 28 + (index % 5) * 7 : index % 4 === 0 ? 38 : 0,
      impulseTicks: impulseMode === "field" || impulseMode === "contour" || impulseMode === "full" ? 46 + (index % 5) * 9 : 18 + (index % 3) * 8,
    },
    letterEdits: index % 3 === 1 ? readableLetterEdits(index + 20) : {},
    cellEdits: index % 4 === 0 ? generatedCellEdits(index + 30) : {},
    colors: ["#ffffff", "#000000", "#ffffff", "#000000"],
  };
  presetLabels[name] = label;
});

kineticImpulseSeeds.forEach(([name, label, text, profile], index) => {
  const s = index % 2 ? -1 : 1;
  const profileValues = {
    arc: { wave: 8, twist: 16, shear: 44, arc: 92, bulge: -18, perspective: 28, vectorPull: 88, fanWarp: 10 },
    fold: { wave: -6, twist: -64, shear: 14, arc: -18, bulge: 42, perspective: -54, blockShift: 24, threeMode: "fold", threeDepth: 86, threeBend: 74 },
    spiral: { wave: 24, twist: 108, shear: -24, pinch: -36, spin: 42, orbitWarp: 84, tunnelWarp: 28, threeMode: "vortex", threeDepth: 92 },
    tunnel: { wave: 10, twist: 18, shear: 0, pinch: 48, fisheye: 64, tunnelWarp: 106, perspective: 66, threeMode: "tunnel", threeDepth: 118 },
    slice: { wave: 0, twist: 8, shear: -74, slice: 92, blockShift: 76, jitter: 24, pixelate: 3 },
    fan: { wave: 18, twist: -24, shear: 88, fanWarp: 112, perspective: -36, arc: 48, vectorPull: 42 },
    pinch: { wave: -18, twist: 34, shear: 16, pinch: -72, bulge: 84, fisheye: -42, orbitWarp: 28 },
    stack: { wave: 4, twist: 0, shear: -18, slice: 30, blockShift: 46, ripple: 72, arc: -64 },
    magnet: { wave: 14, twist: 42, shear: 22, vectorPull: 124, orbitWarp: 54, threeMode: "magnet", threeDepth: 104, threeBend: 74 },
    ring: { wave: -10, twist: 52, shear: -34, spin: -34, fisheye: 54, orbitWarp: 92, tunnelWarp: -44 },
    hum: { wave: 36, twist: -12, shear: 36, ripple: 96, jitter: 12, arc: 24, fanWarp: -56 },
    data: { wave: -22, twist: 76, shear: -48, perspective: 74, slice: -36, blockShift: 52, threeMode: "slabs", threeDepth: 82 },
  }[profile];
  const palette = index % 3 === 0
    ? ["#ffffff", "#000000", "#b8f7ff", "#000000"]
    : index % 3 === 1
      ? ["#0a0a0a", "#ffffff", "#ffef62", "#f4f1df"]
      : ["#ffffff", "#090909", "#65f0a1", "#050505"];

  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Trebuchet MS", "Courier New"][index % 4],
    values: {
      fontSize: 116 + (index % 5) * 12,
      fontWeight: 900,
      tracking: -18 + (index % 6) * 4,
      italic: s * (index % 4) * 2,
      wave: s * (profileValues.wave ?? 0),
      frequency: Number((1.5 + (index % 7) * 0.8).toFixed(1)),
      twist: s * (profileValues.twist ?? 0),
      shear: s * (profileValues.shear ?? 0),
      pinch: profileValues.pinch ?? s * (index % 4) * 8,
      jitter: profileValues.jitter ?? 6 + (index % 5) * 4,
      trail: profile === "arc" || profile === "hum" ? 28 : 0,
      depth: 8 + (index % 5) * 12,
      arc: s * (profileValues.arc ?? 0),
      bulge: profileValues.bulge ?? 0,
      perspective: s * (profileValues.perspective ?? 0),
      slice: profileValues.slice ?? 0,
      spin: s * (profileValues.spin ?? 0),
      ripple: s * (profileValues.ripple ?? 0),
      blockShift: s * (profileValues.blockShift ?? 0),
      fisheye: profileValues.fisheye ?? 0,
      vectorPull: s * (profileValues.vectorPull ?? 0),
      orbitWarp: s * (profileValues.orbitWarp ?? 0),
      tunnelWarp: s * (profileValues.tunnelWarp ?? 0),
      fanWarp: s * (profileValues.fanWarp ?? 0),
      threeDepth: profileValues.threeDepth ?? 0,
      threeBend: s * (profileValues.threeBend ?? 0),
      threeSkew: profileValues.threeMode ? 42 + (index % 4) * 12 : 0,
      threeRotateX: profileValues.threeMode ? 4 + (index % 3) * 5 : 0,
      threeRotateY: profileValues.threeMode ? s * (10 + (index % 3) * 8) : 0,
      threeRotateZ: profileValues.threeMode ? s * (index % 4) * 3 : 0,
      threeZoom: 100 + (index % 4) * 4,
      threePerspective: 46 + (index % 4) * 6,
      threeExtrude: profileValues.threeMode ? 18 + (index % 5) * 10 : 0,
      threeRelief: profileValues.threeMode ? 14 + (index % 4) * 8 : 0,
      threeLight: 64 + (index % 5) * 8,
    },
    handles: [
      { x: 0.07 + (index % 3) * 0.015, y: 0.17 + (index % 4) * 0.02 },
      { x: 0.92 - (index % 3) * 0.012, y: 0.13 + (index % 5) * 0.018 },
      { x: 0.9 - (index % 2) * 0.02, y: 0.82 - (index % 4) * 0.018 },
      { x: 0.08 + (index % 4) * 0.012, y: 0.84 - (index % 5) * 0.018 },
    ],
    fx: {
      fillMode: index % 4 === 0 ? "scan" : "solid",
      fillAlpha: 100,
      strokeMode: ["solid", "broken", "double", "tube"][index % 4],
      strokeAlign: "outside",
      textureMode: ["none", "toner", "barcode", "thermal", "photocopy"][index % 5],
      filterMode: index % 5 === 0 ? "threshold" : "none",
      dotBodyMode: "mixed",
      threeMode: profileValues.threeMode || "none",
      patternScale: 8 + (index % 6) * 3,
      strokeWidth: 2 + (index % 5) * 2,
      strokeOffset: index % 3,
      outlineLayers: index % 4 === 0 ? 2 : 1,
      outlineGap: 3 + (index % 4),
      strokeBreak: 6 + (index % 5) * 8,
      inlineCut: index % 4 === 1 ? 14 : 0,
      holePunch: index % 5 === 2 ? 18 : 0,
      pixelate: profileValues.pixelate || (index % 4 === 0 ? 2 : 1),
      roughen: 8 + (index % 6) * 8,
      edgeImpulse: 0,
      edgeClump: 0,
      edgeDotSize: 10,
      edgeSpread: 22,
      edgeBreak: 34,
      glow: 0,
      textureAmount: 18 + (index % 6) * 11,
      filterAmount: index % 5 === 0 ? 92 : 0,
      filterBlur: 0,
      filterContrast: index % 5 === 0 ? 190 : 100,
      filterFeedback: 0,
      strokeColor: palette[0],
      overlayDensity: 0,
      lineWork: 0,
      microText: "impulse_field / smooth_current / vector_deform / static_graphics",
      techBoxesToggle: false,
      codeLinesToggle: false,
      browserStripToggle: false,
      badgesToggle: false,
      registrationToggle: false,
      layoutMode: "free",
      layoutSplit: 48,
      layoutTilt: s * (index % 3),
      layoutInset: 12,
      plasticShine: 0,
      electricMode: "off",
      electricVoltage: 0,
      electricCurrent: 0,
      electricFrequency: 6,
      electricStatic: 0,
      electricArcs: 0,
      electricTraces: 0,
      electricNeon: 0,
      electricOverload: 0,
      impulseMode: index % 3 === 0 ? "full" : index % 3 === 1 ? "contour" : "spark",
      impulseField: 64 + (index % 6) * 9,
      impulseBend: 42 + (index % 7) * 11,
      impulseBit: 62 + (index % 5) * 9,
      impulseSparks: 22 + (index % 7) * 12,
      impulseJump: 10 + (index % 6) * 8,
      impulseDebris: 24 + (index % 6) * 11,
      impulseTopo: 34 + (index % 7) * 10,
      impulseBoot: index % 4 === 0 ? 42 : 0,
      impulseReadability: 74 + (index % 4) * 5,
      impulseRays: 18 + (index % 6) * 12,
      impulseRings: profile === "ring" || profile === "tunnel" ? 82 : (index % 5) * 12,
      impulseTicks: 34 + (index % 6) * 11,
    },
    letterEdits: index % 2 ? readableLetterEdits(index + 70) : {},
    cellEdits: index % 3 === 0 ? generatedCellEdits(index + 80) : {},
    colors: palette,
  };
  presetLabels[name] = label;
});

// ---- Extra mono pack ----------------------------------------------------
// Each variant uses a distinct typographic trick + a guaranteed-contrast
// palette (fill vs background luminance always strongly different).
const monoExtraPalettes = [
  // [fill (text), shadow, mesh accent, background]
  ["#0a0b09", "#5d5d59", "#7ad7ff", "#efede4"], // cream bg, dark text + cyan
  ["#101010", "#262626", "#65f0a1", "#d7d7d2"], // light grey bg, dark text + lime
  ["#0a0b09", "#171717", "#f3dd58", "#efede4"], // cream bg, dark text + amber
  ["#0a0b09", "#5d5d59", "#5a82e8", "#efede4"], // cream bg, dark text + cobalt
  ["#101010", "#262626", "#f5bf48", "#cfcfc7"], // warmer cream bg, dark text
  ["#efede4", "#a8a394", "#65f0a1", "#101010"], // dark bg, cream text + lime
  ["#0a0b09", "#171717", "#cfff31", "#efede4"], // cream bg, dark text + electric lime
  ["#101010", "#262626", "#ff73cf", "#efede4"], // cream bg, dark text + pink
  ["#efede4", "#a8a394", "#7ad7ff", "#0a0b09"], // black bg, cream text + cyan
  ["#0a0b09", "#171717", "#42d2ff", "#efede4"], // cream bg, dark text + ice
  ["#0a0b09", "#3b3b38", "#ff4f2e", "#efede4"],
  ["#efede4", "#77736a", "#cfff31", "#111110"],
  ["#0a0b09", "#262626", "#a6a6ff", "#e6e1d5"],
  ["#0a0b09", "#4a4a46", "#ff2aa8", "#f0eee8"],
  ["#f5f0dd", "#9e9a8f", "#42d2ff", "#070707"],
  ["#101010", "#30302d", "#65f0a1", "#f6f0dc"],
];

// Per-index typographic experiment: each entry is a distinctive trick
// (stack / repeat / outline / italic / pixel / holes / huge / tight)
// applied in addition to the per-variant warp values below.
const MONO_EXTRA_TYPO = [
  // 0 Ribbon — wide tracking, slim weight, gradient
  { font: "Helvetica Neue", weight: 600, tracking: 24, italic: 0, fontSize: 142, fillMode: "gradient", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 1 Blueprint — thick triple outline, thin fill
  { font: "Verdana", weight: 900, tracking: -8, italic: 0, fontSize: 148, fillMode: "solid", strokeMode: "double", strokeWidth: 12, outlineLayers: 3, outlineGap: 8, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 2 Ledger — multi-line stack
  { font: "Georgia", weight: 800, tracking: 2, italic: 0, fontSize: 132, multilineText: "LED\nGER", fillMode: "solid", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 3 Terminal — monospace, dense tracking, dotted stroke
  { font: "Courier New", weight: 700, tracking: 8, italic: 0, fontSize: 132, fillMode: "solid", strokeMode: "dotted", strokeWidth: 4, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 4 Receipt — tiny stacked repeat
  { font: "system-ui", weight: 700, tracking: 4, italic: 0, fontSize: 118, multilineText: "RECEIPT\nRECEIPT\nRECEIPT", fillMode: "solid", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 5 Punch — hole-punched bold
  { font: "Helvetica Neue", weight: 900, tracking: -6, italic: 0, fontSize: 152, fillMode: "solid", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 55, inlineCut: 30 },
  // 6 Routing — italic, scan fill, broken stroke
  { font: "Courier New", weight: 800, tracking: -2, italic: 12, fontSize: 140, fillMode: "scan", strokeMode: "broken", strokeWidth: 3, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 7 Notch — pixelated mono
  { font: "Times New Roman", weight: 900, tracking: -4, italic: 0, fontSize: 154, fillMode: "solid", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 5, holePunch: 0, inlineCut: 0 },
  // 8 Caliper — double thick outline on cream-on-black
  { font: "Verdana", weight: 900, tracking: 6, italic: 0, fontSize: 146, fillMode: "dotbody", strokeMode: "beads", strokeWidth: 6, outlineLayers: 2, outlineGap: 6, pixelate: 1, holePunch: 0, inlineCut: 0 },
  // 9 Telegraph — dot-matrix style
  { font: "Georgia", weight: 800, tracking: 14, italic: 0, fontSize: 138, fillMode: "stripes", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 3, holePunch: 0, inlineCut: 0 },
  { font: "Arial Black", weight: 900, tracking: -18, italic: 0, fontSize: 162, fillMode: "transparent", strokeMode: "boxed", strokeWidth: 15, strokeOffset: 10, outlineLayers: 2, outlineGap: 12, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 0, twist: 8, shear: -18, blockShift: 36, textureMode: "pcb", filterMode: "threshold", layoutMode: "terminal", electricMode: "busgrid", electricVoltage: 96, electricCurrent: 78, electricTraces: 112, lineWork: 82, impulseMode: "field", impulseField: 70, impulseTicks: 60 },
  { font: "Impact", weight: 900, tracking: -24, italic: -4, fontSize: 174, fillMode: "solid", strokeMode: "ribbon", strokeWidth: 5, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 14, wave: -6, twist: -22, shear: 34, pinch: -28, bulge: 34, textureMode: "toner", filterMode: "none", layoutMode: "free", impulseMode: "contour", impulseTopo: 82, impulseRings: 34, edgeImpulse: 34 },
  { font: "Courier New", weight: 900, tracking: 2, italic: 0, fontSize: 142, fillMode: "matrix", strokeMode: "broken", strokeWidth: 7, strokeBreak: 56, outlineLayers: 1, outlineGap: 4, pixelate: 3, holePunch: 22, inlineCut: 32, wave: 18, twist: 5, shear: -8, slice: 42, textureMode: "security", filterMode: "xerox", electricMode: "iontrail", electricVoltage: 84, electricCurrent: 96, electricStatic: 28, impulseMode: "spark", impulseSparks: 82, impulseDebris: 44, impulseReadability: 84 },
  { font: "Verdana", weight: 900, tracking: -10, italic: 0, fontSize: 156, fillMode: "checker", strokeMode: "double", strokeWidth: 10, strokeOffset: 5, outlineLayers: 3, outlineGap: 6, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 3, twist: 18, shear: 0, pinch: 32, textureMode: "dither", filterMode: "thermal", electricMode: "corona", electricVoltage: 74, electricCurrent: 52, electricStatic: 86, impulseMode: "mono", impulseBit: 78, impulseField: 38 },
  { font: "Helvetica Neue", weight: 900, tracking: 16, italic: 0, fontSize: 138, fillMode: "scan", strokeMode: "tube", strokeWidth: 12, outlineLayers: 2, outlineGap: 14, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 26, twist: -10, shear: -42, arc: -34, textureMode: "barcode", filterMode: "lcd", electricMode: "iontrail", electricVoltage: 90, electricCurrent: 110, electricNeon: 62, impulseMode: "field", impulseField: 88, impulseRays: 24 },
  { font: "Arial Black", weight: 900, tracking: -6, italic: 0, fontSize: 150, fillMode: "dots", strokeMode: "dotted", strokeWidth: 9, strokeBreak: 22, outlineLayers: 1, outlineGap: 4, pixelate: 4, holePunch: 48, inlineCut: 20, roughen: 54, textureMode: "pixelgrid", filterMode: "threshold", electricMode: "busgrid", electricVoltage: 72, electricTraces: 92, impulseMode: "mono", impulseBit: 104, impulseReadability: 90 },
  { font: "Georgia", weight: 900, tracking: -2, italic: 18, fontSize: 168, fillMode: "transparent", strokeMode: "beads", strokeWidth: 8, outlineLayers: 2, outlineGap: 5, pixelate: 1, holePunch: 0, inlineCut: 0, wave: -24, twist: 42, shear: 16, arc: 44, textureMode: "glue", filterMode: "bloom", electricMode: "corona", electricVoltage: 88, electricStatic: 98, electricNeon: 50, impulseMode: "spark", impulseSparks: 56, impulseDebris: 34 },
  { font: "Trebuchet MS", weight: 900, tracking: 8, italic: 0, fontSize: 144, fillMode: "solid", strokeMode: "boxed", strokeWidth: 4, strokeOffset: 16, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 36, wave: 0, twist: 0, shear: -28, slice: 66, blockShift: 22, textureMode: "photocopy", filterMode: "xerox", layoutMode: "security", impulseMode: "contour", impulseTopo: 92, impulseTicks: 78, lineWork: 68 },
  { font: "Courier New", weight: 900, tracking: 22, italic: 0, fontSize: 136, fillMode: "matrix", strokeMode: "solid", strokeWidth: 0, outlineLayers: 1, outlineGap: 4, pixelate: 2, holePunch: 0, inlineCut: 12, wave: 8, twist: 0, shear: 0, blockShift: 48, textureMode: "pcb", filterMode: "none", electricMode: "busgrid", electricVoltage: 102, electricTraces: 120, electricCurrent: 64, impulseMode: "field", impulseField: 62, impulseTicks: 90 },
  { font: "Arial Black", weight: 900, tracking: -12, italic: 9, fontSize: 158, fillMode: "gradient", strokeMode: "ribbon", strokeWidth: 11, outlineLayers: 2, outlineGap: 9, pixelate: 1, holePunch: 10, inlineCut: 0, wave: 36, twist: -28, shear: 18, pinch: -34, ripple: 44, textureMode: "halftone", filterMode: "chromatic", electricMode: "iontrail", electricVoltage: 92, electricCurrent: 118, impulseMode: "full", impulseField: 84, impulseSparks: 48, impulseRays: 42 },
  { font: "Impact", weight: 900, tracking: -18, italic: 0, fontSize: 170, fillMode: "transparent", strokeMode: "broken", strokeWidth: 18, strokeBreak: 68, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 0, twist: 14, shear: 42, slice: 54, textureMode: "toner", filterMode: "threshold", electricMode: "corona", electricVoltage: 82, electricStatic: 76, impulseMode: "spark", impulseSparks: 90, impulseDebris: 72 },
  { font: "Trebuchet MS", weight: 900, tracking: 4, italic: -10, fontSize: 148, fillMode: "stripes", strokeMode: "tube", strokeWidth: 6, outlineLayers: 3, outlineGap: 8, pixelate: 1, holePunch: 0, inlineCut: 0, wave: -18, twist: 62, shear: -22, orbitWarp: 54, textureMode: "barcode", filterMode: "lcd", electricMode: "busgrid", electricVoltage: 74, electricCurrent: 82, electricTraces: 80, impulseMode: "contour", impulseTopo: 70, impulseRings: 76 },
  { font: "Arial Black", weight: 900, tracking: -8, italic: 0, fontSize: 164, fillMode: "dots", strokeMode: "solid", strokeWidth: 3, outlineLayers: 1, outlineGap: 4, pixelate: 6, holePunch: 28, inlineCut: 48, roughen: 70, wave: 10, twist: -12, shear: 0, textureMode: "dotfield", filterMode: "xerox", electricMode: "iontrail", electricVoltage: 86, electricCurrent: 96, impulseMode: "mono", impulseBit: 112, impulseBoot: 46 },
  { font: "Courier New", weight: 800, tracking: -4, italic: 0, fontSize: 126, multilineText: "COM\nMAND", fillMode: "scan", strokeMode: "double", strokeWidth: 5, outlineLayers: 2, outlineGap: 6, pixelate: 2, holePunch: 0, inlineCut: 0, wave: 0, twist: 0, shear: -8, blockShift: 60, textureMode: "security", filterMode: "crt", layoutMode: "terminal", electricMode: "busgrid", electricVoltage: 78, electricTraces: 118, impulseMode: "field", impulseField: 74, impulseTicks: 80 },
  { font: "Verdana", weight: 900, tracking: 6, italic: 0, fontSize: 146, fillMode: "transparent", strokeMode: "double", strokeWidth: 13, strokeOffset: 12, outlineLayers: 4, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 18, wave: 4, twist: 20, shear: 12, textureMode: "photocopy", filterMode: "threshold", electricMode: "corona", electricVoltage: 72, electricStatic: 66, impulseMode: "contour", impulseTopo: 88, impulseReadability: 92 },
  { font: "Helvetica Neue", weight: 900, tracking: 26, italic: 0, fontSize: 132, fillMode: "matrix", strokeMode: "boxed", strokeWidth: 6, strokeOffset: 18, outlineLayers: 1, outlineGap: 4, pixelate: 2, holePunch: 16, inlineCut: 0, wave: -8, twist: 0, shear: -36, textureMode: "pixelgrid", filterMode: "lcd", electricMode: "busgrid", electricVoltage: 96, electricTraces: 104, impulseMode: "mono", impulseBit: 86 },
  { font: "Arial Black", weight: 900, tracking: -14, italic: 0, fontSize: 154, fillMode: "checker", strokeMode: "beads", strokeWidth: 7, outlineLayers: 2, outlineGap: 10, pixelate: 1, holePunch: 34, inlineCut: 24, wave: 24, twist: 34, shear: 0, pinch: 42, textureMode: "dither", filterMode: "thermal", electricMode: "corona", electricVoltage: 84, electricStatic: 84, impulseMode: "spark", impulseSparks: 60, impulseDebris: 48 },
  { font: "Georgia", weight: 900, tracking: -6, italic: 12, fontSize: 160, fillMode: "solid", strokeMode: "ribbon", strokeWidth: 8, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 46, twist: -52, shear: 18, arc: -38, textureMode: "glue", filterMode: "none", electricMode: "iontrail", electricVoltage: 72, electricCurrent: 100, impulseMode: "field", impulseField: 92, impulseRays: 34 },
  { font: "Impact", weight: 900, tracking: -20, italic: 0, fontSize: 178, fillMode: "transparent", strokeMode: "tube", strokeWidth: 16, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 0, twist: 0, shear: 54, perspective: 38, textureMode: "toner", filterMode: "bloom", electricMode: "busgrid", electricVoltage: 110, electricCurrent: 70, electricTraces: 96, impulseMode: "full", impulseField: 68, impulseBit: 74 },
  { font: "Courier New", weight: 900, tracking: 18, italic: 0, fontSize: 142, fillMode: "scan", strokeMode: "broken", strokeWidth: 4, strokeBreak: 46, outlineLayers: 1, outlineGap: 4, pixelate: 4, holePunch: 18, inlineCut: 34, wave: -4, twist: 12, shear: -18, slice: 48, textureMode: "barcode", filterMode: "crt", electricMode: "iontrail", electricVoltage: 80, electricCurrent: 112, impulseMode: "mono", impulseBit: 92, impulseBoot: 54 },
  { font: "Arial Black", weight: 900, tracking: -10, italic: -8, fontSize: 166, fillMode: "dotbody", strokeMode: "beads", strokeWidth: 9, outlineLayers: 1, outlineGap: 4, pixelate: 1, holePunch: 0, inlineCut: 0, wave: 12, twist: 44, shear: -12, pinch: -46, dotSize: 22, dotSpacing: 11, edgeImpulse: 72, edgeClump: 48, textureMode: "dotfield", filterMode: "none", electricMode: "corona", electricVoltage: 88, electricStatic: 72, impulseMode: "contour", impulseTopo: 80, impulseTicks: 62 },
];

const MONO_EXTRA_TEXTURE = [
  "photocopy", "barcode", "halftone", "pcb", "security",
  "toner", "halftone", "glue", "dotfield", "pixelgrid",
  "pcb", "toner", "security", "dither", "barcode",
  "pixelgrid", "glue", "photocopy", "pcb", "halftone",
  "toner", "barcode", "dotfield", "security", "photocopy",
  "pixelgrid", "dither", "glue", "toner", "dotfield",
];

const MONO_EXTRA_LAYOUT = [
  "free", "tag", "browser", "pcb", "security", "free", "poster", "free", "free", "free",
  "terminal", "free", "security", "free", "browser", "free", "tag", "security", "pcb", "free",
  "free", "rave", "free", "terminal", "xerox", "arcade", "pcb", "tag", "free", "security",
];

const MONO_EXTRA_IMPULSE = [
  "mono", "field", "mono", "contour", "full", "mono", "field", "mono", "contour", "mono",
  "field", "contour", "spark", "mono", "field", "mono", "spark", "contour", "field", "full",
  "spark", "contour", "mono", "field", "contour", "mono", "spark", "field", "full", "contour",
];

monoImpulseExtraSeeds.forEach(([name, label, text, flavor], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = monoExtraPalettes[index % monoExtraPalettes.length];
  const typo = MONO_EXTRA_TYPO[index] || MONO_EXTRA_TYPO[index % MONO_EXTRA_TYPO.length];
  presets[name] = {
    text: typo.multilineText || text,
    font: typo.font,
    values: {
      fontSize: typo.fontSize,
      fontWeight: typo.weight,
      tracking: typo.tracking,
      italic: typo.italic,
      wave: typo.wave ?? s * (8 + (index % 5) * 6),
      frequency: Number((2.4 + (index % 4) * 0.6).toFixed(1)),
      twist: typo.twist ?? s * (10 + (index % 4) * 8),
      shear: typo.shear ?? -s * (12 + (index % 5) * 9),
      pinch: typo.pinch ?? s * (index % 4) * 6,
      jitter: typo.jitter ?? 4 + (index % 6) * 5,
      trail: typo.trail ?? (index % 4 === 0 ? 18 : 0),
      depth: typo.depth ?? 22 + (index % 4) * 10,
      arc: typo.arc ?? s * (index % 3) * 14,
      bulge: typo.bulge ?? s * (4 + (index % 5) * 7),
      perspective: typo.perspective ?? s * (index % 6) * 7,
      slice: typo.slice ?? (flavor === "punch" || flavor === "notch" ? 24 + (index % 3) * 6 : (index % 5) * 4),
      spin: typo.spin ?? s * (index % 3) * 5,
      ripple: typo.ripple ?? s * (index % 4) * 8,
      blockShift: typo.blockShift ?? (flavor === "ledger" || flavor === "routing" ? 22 + (index % 3) * 10 : 0),
      fisheye: typo.fisheye ?? s * (index % 4) * 6,
      strokeWidth: typo.strokeWidth ?? 0,
      strokeOffset: typo.strokeOffset ?? 0,
      outlineLayers: typo.outlineLayers ?? 1,
      outlineGap: typo.outlineGap ?? 4,
      strokeBreak: typo.strokeBreak ?? 0,
      inlineCut: typo.inlineCut ?? 0,
      holePunch: typo.holePunch ?? 0,
      pixelate: typo.pixelate ?? 1,
      roughen: typo.roughen ?? 0,
      dotSize: typo.dotSize ?? 14,
      dotSpacing: typo.dotSpacing ?? 10,
      dotDropout: typo.dotDropout ?? 6,
      dotJitter: typo.dotJitter ?? 2,
      edgeImpulse: typo.edgeImpulse ?? 0,
      edgeClump: typo.edgeClump ?? 0,
      edgeDotSize: typo.edgeDotSize ?? 8,
      edgeSpread: typo.edgeSpread ?? 22,
      edgeBreak: typo.edgeBreak ?? 28,
      glow: typo.glow ?? 0,
      textureAmount: typo.textureAmount ?? 35 + (index % 5) * 10,
      filterAmount: typo.filterAmount ?? 0,
      filterBlur: typo.filterBlur ?? 0,
      filterContrast: typo.filterContrast ?? 100,
      filterFeedback: typo.filterFeedback ?? 0,
      overlayDensity: typo.overlayDensity ?? 0,
      lineWork: typo.lineWork ?? (index % 4 === 0 ? 36 : 0),
      patternScale: typo.patternScale ?? 12 + (index % 6) * 4,
      fillAlpha: typo.fillAlpha ?? 100,
      threeDepth: 0,
      threeBend: 0,
      threeSkew: 0,
      threeRotateX: 0,
      threeRotateY: 0,
      threeRotateZ: 0,
      threeZoom: 100,
      threePerspective: 52,
      threeExtrude: 0,
      threeRelief: 0,
      threeLight: 52,
      vectorPull: typo.vectorPull ?? 0,
      orbitWarp: typo.orbitWarp ?? 0,
      tunnelWarp: typo.tunnelWarp ?? 0,
      fanWarp: typo.fanWarp ?? 0,
      impulseField: typo.impulseField ?? 28 + (index % 5) * 12,
      impulseBend: typo.impulseBend ?? 48,
      impulseBit: typo.impulseBit ?? 30 + (index % 4) * 14,
      impulseSparks: typo.impulseSparks ?? 0,
      impulseJump: typo.impulseJump ?? 0,
      impulseDebris: typo.impulseDebris ?? 0,
      impulseTopo: typo.impulseTopo ?? 0,
      impulseBoot: typo.impulseBoot ?? 0,
      impulseReadability: typo.impulseReadability ?? 78,
      impulseRays: typo.impulseRays ?? 0,
      impulseRings: typo.impulseRings ?? 0,
      impulseTicks: typo.impulseTicks ?? (index % 3 === 0 ? 22 : 0),
      layoutSplit: 48,
      layoutTilt: 0,
      layoutInset: 18,
      plasticShine: 0,
      electricVoltage: typo.electricVoltage ?? 0,
      electricCurrent: typo.electricCurrent ?? 0,
      electricFrequency: typo.electricFrequency ?? 6,
      electricStatic: typo.electricStatic ?? 0,
      electricArcs: typo.electricArcs ?? 0,
      electricTraces: typo.electricTraces ?? 0,
      electricNeon: typo.electricNeon ?? 0,
      electricOverload: typo.electricOverload ?? 0,
    },
    fx: {
      fillMode: typo.fillMode,
      strokeMode: typo.strokeMode,
      strokeAlign: typo.strokeAlign ?? "outside",
      textureMode: typo.textureMode ?? MONO_EXTRA_TEXTURE[index % MONO_EXTRA_TEXTURE.length],
      filterMode: typo.filterMode ?? (index % 4 === 0 ? "xerox" : index % 4 === 1 ? "thermal" : "none"),
      dotBodyMode: "full",
      threeMode: "none",
      layoutMode: typo.layoutMode ?? MONO_EXTRA_LAYOUT[index % MONO_EXTRA_LAYOUT.length],
      electricMode: typo.electricMode ?? "off",
      impulseMode: typo.impulseMode ?? MONO_EXTRA_IMPULSE[index % MONO_EXTRA_IMPULSE.length],
      strokeColor: palette[3],
      microText: "",
    },
    colors: palette,
    handles: [
      { x: 0.1, y: 0.18 + (index % 3) * 0.03 },
      { x: 0.9, y: 0.18 + (index % 3) * 0.03 },
      { x: 0.9, y: 0.82 - (index % 3) * 0.03 },
      { x: 0.1, y: 0.82 - (index % 3) * 0.03 },
    ],
    letterEdits: {},
    cellEdits: {},
  };
  presetLabels[name] = label;
});

// ---- Extra kinetic pack -------------------------------------------------
// More aggressive glitch/displacement than the first 12. Brighter / dirtier
// palettes, bigger warp values, glitchy fillModes and textures.
const kineticExtraPalettes = [
  // [fill (text), shadow, mesh accent, background] — every pair has high luminance contrast.
  ["#0a0b09", "#262626", "#ff2aa8", "#efede4"], // cream bg + dark text + magenta accent
  ["#cfff31", "#262626", "#ff2aa8", "#0a0b09"], // black bg + lime text + magenta accent
  ["#7ad7ff", "#262626", "#efede4", "#101010"], // dark bg + cyan text + cream accent
  ["#efede4", "#a8a394", "#ff42b8", "#0a0b09"], // black bg + cream text + pink accent
  ["#65f0a1", "#262626", "#efede4", "#0a0b09"], // black bg + green text + cream accent
  ["#101010", "#171717", "#f5bf48", "#efede4"], // cream bg + dark text + amber accent
  ["#0a0b09", "#262626", "#42d2ff", "#efede4"], // cream bg + dark text + ice accent
  ["#ff73cf", "#171717", "#cfff31", "#0a0b09"], // black bg + pink text + lime accent
  ["#0a0b09", "#262626", "#cfff31", "#efede4"], // cream bg + dark text + lime accent
  ["#efede4", "#0a0b09", "#ff2aa8", "#101010"], // black bg + cream text + magenta accent
  ["#ff4f2e", "#101010", "#7ad7ff", "#0a0b09"],
  ["#0a0b09", "#171717", "#ff73cf", "#f5f0dd"],
  ["#f3dd58", "#262626", "#42d2ff", "#101010"],
  ["#101010", "#3a3a34", "#cfff31", "#efede4"],
  ["#7ad7ff", "#0a0b09", "#ff4f2e", "#111110"],
  ["#efede4", "#5d5d59", "#65f0a1", "#0a0b09"],
];

// Per-index typographic experiment for kinetic family — louder than mono extra.
const KIN_EXTRA_TYPO = [
  // 0 Splatter — wild italic + extra-bold + tight tracking
  { font: "Impact", weight: 900, tracking: -14, italic: 15, fontSize: 158, text: null, fillMode: "dots", multilineText: null },
  // 1 Cascade — vertical stack of letters
  { font: "Arial Black", weight: 900, tracking: 18, italic: 0, fontSize: 96, multilineText: "CAS\nCAD\nE", fillMode: "stripes" },
  // 2 Storm — extreme negative tracking (overlapping letters)
  { font: "Helvetica Neue", weight: 900, tracking: -22, italic: -8, fontSize: 168, multilineText: null, fillMode: "scan" },
  // 3 Crystal — giant outline (strokeWidth 18, layers 4)
  { font: "Trebuchet MS", weight: 900, tracking: -4, italic: 0, fontSize: 152, fillMode: "matrix", strokeWidthOverride: 18, outlineLayersOverride: 4, outlineGapOverride: 10 },
  // 4 Wreck — heavily damaged (holePunch 70, inlineCut 45, roughen big)
  { font: "Verdana", weight: 900, tracking: -2, italic: 0, fontSize: 156, fillMode: "checker", holePunchOverride: 70, inlineCutOverride: 45, roughenOverride: 85 },
  // 5 Shred — repeat word horizontally with strong slice
  { font: "Impact", weight: 900, tracking: -10, italic: 0, fontSize: 132, text: "SHRED SHRED", fillMode: "checker" },
  // 6 Vortex+ — extreme italic
  { font: "Arial Black", weight: 900, tracking: -6, italic: 17, fontSize: 154, fillMode: "dotbody" },
  // 7 Bend — huge bend + wide tracking + condensed
  { font: "Courier New", weight: 900, tracking: 12, italic: 0, fontSize: 148, fillMode: "stripes" },
  // 8 Flicker — neon double-outline, fragmented text
  { font: "Helvetica Neue", weight: 800, tracking: 4, italic: 0, fontSize: 144, fillMode: "scan", strokeWidthOverride: 8, outlineLayersOverride: 2, outlineGapOverride: 12 },
  // 9 Explode — repeat scattered word with bulge
  { font: "Impact", weight: 900, tracking: 0, italic: 0, fontSize: 162, text: "EXPLODE", fillMode: "dots" },
  { font: "Arial Black", weight: 900, tracking: -28, italic: 0, fontSize: 176, fillMode: "transparent", strokeWidthOverride: 21, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 4, twistOverride: -18, shearOverride: 70, pinchOverride: -54, sliceOverride: 72, strokeBreakOverride: 74, electricMode: "busgrid", electricVoltage: 110, electricTraces: 120, impulseMode: "field", impulseField: 96 },
  { font: "Trebuchet MS", weight: 900, tracking: 10, italic: -14, fontSize: 150, fillMode: "gradient", strokeWidthOverride: 5, outlineLayersOverride: 3, outlineGapOverride: 10, waveOverride: -44, twistOverride: 76, shearOverride: -24, orbitWarpOverride: 88, fisheyeOverride: 58, electricMode: "corona", electricVoltage: 82, electricStatic: 92, impulseMode: "contour", impulseTopo: 88, impulseRings: 92 },
  { font: "Courier New", weight: 900, tracking: 16, italic: 0, fontSize: 136, fillMode: "matrix", strokeWidthOverride: 10, outlineLayersOverride: 2, outlineGapOverride: 5, waveOverride: 18, twistOverride: 0, shearOverride: -42, blockShiftOverride: 112, sliceOverride: 38, electricMode: "iontrail", electricVoltage: 104, electricCurrent: 126, impulseMode: "mono", impulseBit: 112, impulseBoot: 60 },
  { font: "Helvetica Neue", weight: 900, tracking: -12, italic: 8, fontSize: 156, fillMode: "dotbody", strokeWidthOverride: 8, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 28, twistOverride: 44, shearOverride: 12, jitterOverride: 82, edgeClumpOverride: 86, edgeImpulseOverride: 104, electricMode: "corona", electricVoltage: 94, electricStatic: 110, impulseMode: "spark", impulseSparks: 104, impulseDebris: 86 },
  { font: "Impact", weight: 900, tracking: 28, italic: 0, fontSize: 130, multilineText: "RAIL\nRAIL", fillMode: "stripes", strokeWidthOverride: 3, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 0, twistOverride: 0, shearOverride: 54, sliceOverride: 96, blockShiftOverride: 126, electricMode: "busgrid", electricVoltage: 122, electricTraces: 112, impulseMode: "field", impulseTicks: 102 },
  { font: "Arial Black", weight: 900, tracking: -16, italic: 0, fontSize: 166, fillMode: "dots", strokeWidthOverride: 12, outlineLayersOverride: 2, outlineGapOverride: 16, waveOverride: 54, twistOverride: -62, shearOverride: 20, rippleOverride: 86, tunnelWarpOverride: 90, electricMode: "iontrail", electricVoltage: 112, electricCurrent: 120, electricNeon: 80, impulseMode: "full", impulseRays: 92, impulseSparks: 76 },
  { font: "Verdana", weight: 900, tracking: -18, italic: 0, fontSize: 164, fillMode: "checker", strokeWidthOverride: 15, outlineLayersOverride: 4, outlineGapOverride: 4, waveOverride: -8, twistOverride: 112, shearOverride: -56, pinchOverride: 48, orbitWarpOverride: 120, electricMode: "corona", electricVoltage: 90, electricStatic: 84, impulseMode: "contour", impulseTopo: 104 },
  { font: "Courier New", weight: 900, tracking: -6, italic: 10, fontSize: 142, text: "RELAY://", fillMode: "scan", strokeWidthOverride: 7, outlineLayersOverride: 2, outlineGapOverride: 7, waveOverride: 12, twistOverride: 18, shearOverride: -76, sliceOverride: 84, blockShiftOverride: 90, electricMode: "busgrid", electricVoltage: 98, electricTraces: 120, impulseMode: "field", impulseField: 110 },
  { font: "Arial Black", weight: 900, tracking: -20, italic: -8, fontSize: 170, fillMode: "transparent", strokeWidthOverride: 18, outlineLayersOverride: 2, outlineGapOverride: 18, waveOverride: 18, twistOverride: -34, shearOverride: 24, bulgeOverride: 112, vectorPullOverride: 120, electricMode: "corona", electricVoltage: 108, electricStatic: 86, impulseMode: "spark", impulseRays: 110, impulseDebris: 70 },
  { font: "Georgia", weight: 900, tracking: -12, italic: 22, fontSize: 174, fillMode: "solid", strokeWidthOverride: 4, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 78, twistOverride: 52, shearOverride: -18, pinchOverride: -68, rippleOverride: 104, electricMode: "iontrail", electricVoltage: 86, electricCurrent: 104, impulseMode: "field", impulseField: 86, impulseTicks: 68 },
  { font: "Impact", weight: 900, tracking: -22, italic: 0, fontSize: 166, fillMode: "dots", strokeWidthOverride: 6, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: -30, twistOverride: 130, shearOverride: 44, spinOverride: 92, fisheyeOverride: 96, electricMode: "corona", electricVoltage: 100, electricStatic: 76, impulseMode: "full", impulseRings: 110 },
  { font: "Helvetica Neue", weight: 900, tracking: -14, italic: 0, fontSize: 158, fillMode: "scan", strokeWidthOverride: 13, outlineLayersOverride: 2, outlineGapOverride: 11, waveOverride: 26, twistOverride: 8, shearOverride: 92, sliceOverride: 112, filterFeedbackOverride: 94, electricMode: "iontrail", electricVoltage: 94, electricCurrent: 112, impulseMode: "mono", impulseBit: 104 },
  { font: "Courier New", weight: 900, tracking: 4, italic: 0, fontSize: 124, multilineText: "PUNCH\nCARD", fillMode: "matrix", strokeWidthOverride: 4, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 0, twistOverride: 0, shearOverride: -34, blockShiftOverride: 132, pixelateOverride: 6, electricMode: "busgrid", electricVoltage: 90, electricTraces: 118, impulseMode: "mono", impulseBit: 116 },
  { font: "Trebuchet MS", weight: 900, tracking: 8, italic: 0, fontSize: 146, fillMode: "transparent", strokeWidthOverride: 9, outlineLayersOverride: 5, outlineGapOverride: 13, waveOverride: 42, twistOverride: -88, shearOverride: 18, rippleOverride: 122, electricMode: "corona", electricVoltage: 78, electricStatic: 62, impulseMode: "contour", impulseRings: 120, impulseTopo: 74 },
  { font: "Georgia", weight: 900, tracking: -8, italic: 18, fontSize: 162, fillMode: "stripes", strokeWidthOverride: 11, outlineLayersOverride: 2, outlineGapOverride: 8, waveOverride: -66, twistOverride: 96, shearOverride: -12, orbitWarpOverride: 106, electricMode: "busgrid", electricVoltage: 88, electricTraces: 96, impulseMode: "field", impulseField: 72 },
  { font: "Impact", weight: 900, tracking: -30, italic: 0, fontSize: 180, fillMode: "checker", strokeWidthOverride: 17, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: 0, twistOverride: 0, shearOverride: 120, perspectiveOverride: 74, sliceOverride: 88, electricMode: "iontrail", electricVoltage: 112, electricCurrent: 122, impulseMode: "spark", impulseSparks: 96 },
  { font: "Arial Black", weight: 900, tracking: -16, italic: -12, fontSize: 166, fillMode: "dotbody", strokeWidthOverride: 10, outlineLayersOverride: 2, outlineGapOverride: 6, waveOverride: 22, twistOverride: -118, shearOverride: 48, roughenOverride: 110, holePunchOverride: 76, electricMode: "corona", electricVoltage: 104, electricStatic: 98, impulseMode: "full", impulseDebris: 98 },
  { font: "Helvetica Neue", weight: 900, tracking: 14, italic: 0, fontSize: 138, text: "STROBE STROBE", fillMode: "scan", strokeWidthOverride: 3, outlineLayersOverride: 1, outlineGapOverride: 4, waveOverride: -18, twistOverride: 14, shearOverride: -68, sliceOverride: 126, filterFeedbackOverride: 116, electricMode: "iontrail", electricVoltage: 96, electricCurrent: 128, impulseMode: "mono", impulseBoot: 90 },
  { font: "Courier New", weight: 900, tracking: 18, italic: 0, fontSize: 120, multilineText: "GRID\nFALL", fillMode: "matrix", strokeWidthOverride: 8, outlineLayersOverride: 2, outlineGapOverride: 6, waveOverride: 56, twistOverride: 0, shearOverride: -44, fanWarpOverride: 120, blockShiftOverride: 114, electricMode: "busgrid", electricVoltage: 86, electricTraces: 128, impulseMode: "field", impulseTicks: 108 },
  { font: "Arial Black", weight: 900, tracking: -18, italic: 10, fontSize: 170, fillMode: "gradient", strokeWidthOverride: 14, outlineLayersOverride: 3, outlineGapOverride: 9, waveOverride: 64, twistOverride: -72, shearOverride: 34, bulgeOverride: 98, vectorPullOverride: 126, electricMode: "iontrail", electricVoltage: 128, electricCurrent: 132, electricNeon: 92, impulseMode: "full", impulseSparks: 108, impulseRays: 84 },
];

const KIN_EXTRA_TEXTURE = [
  "dither", "dotfield", "pixelgrid", "halftone", "glue",
  "halftone", "dither", "noise", "barcode", "halftone",
  "photocopy", "dither", "pcb", "dotfield", "barcode",
  "halftone", "glue", "security", "photocopy", "thermal",
  "dither", "barcode", "pixelgrid", "dotfield", "pcb",
  "toner", "photocopy", "thermal", "pixelgrid", "halftone",
].map((m) => (m === "noise" ? "halftone" : m)); // "noise" isn't a textureMode

const KIN_EXTRA_FILTER = [
  "chromatic", "crt", "lcd", "bloom", "threshold",
  "thermal", "chromatic", "lcd", "bloom", "chromatic",
  "threshold", "chromatic", "crt", "bloom", "lcd",
  "thermal", "chromatic", "xerox", "bloom", "thermal",
  "chromatic", "crt", "threshold", "lcd", "bloom",
  "chromatic", "xerox", "bloom", "crt", "chromatic",
];

const KIN_EXTRA_STROKE = [
  "broken", "tube", "beads", "ribbon", "boxed",
  "double", "broken", "tube", "ribbon", "broken",
  "boxed", "double", "tube", "beads", "broken",
  "ribbon", "double", "boxed", "tube", "ribbon",
  "broken", "double", "boxed", "tube", "beads",
  "broken", "dotted", "tube", "boxed", "ribbon",
];

const KIN_EXTRA_LAYOUT = [
  "free", "free", "rave", "free", "vhs", "free", "free", "arcade", "free", "free",
  "security", "free", "terminal", "poster", "browser", "free", "rave", "pcb", "free", "tag",
  "free", "vhs", "terminal", "minidisc", "free", "poster", "security", "arcade", "pcb", "free",
];

const KIN_EXTRA_IMPULSE = [
  "full", "field", "spark", "full", "full", "contour", "spark", "field", "full", "full",
  "field", "contour", "mono", "spark", "field", "full", "contour", "field", "spark", "field",
  "full", "mono", "mono", "contour", "field", "spark", "full", "mono", "field", "full",
];

kineticImpulseExtraSeeds.forEach(([name, label, text, profile], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = kineticExtraPalettes[index % kineticExtraPalettes.length];
  const typo = KIN_EXTRA_TYPO[index] || KIN_EXTRA_TYPO[index % KIN_EXTRA_TYPO.length];
  const big = (base) => base + (index % 4) * 8;
  presets[name] = {
    text: typo.multilineText || typo.text || text,
    font: typo.font,
    values: {
      fontSize: typo.fontSize,
      fontWeight: typo.weight,
      tracking: typo.tracking,
      italic: typo.italic,
      wave: typo.waveOverride ?? s * (profile === "wave" ? 70 : 35 + (index % 5) * 8),
      frequency: Number((3.0 + (index % 5) * 0.6).toFixed(1)),
      twist: typo.twistOverride ?? s * (profile === "vortex" ? 95 : 45 + (index % 4) * 10),
      shear: typo.shearOverride ?? -s * (profile === "bend" ? 90 : 30 + (index % 5) * 9),
      pinch: typo.pinchOverride ?? s * (profile === "crystal" ? 60 : 20 + (index % 4) * 8),
      jitter: typo.jitterOverride ?? (profile === "splatter" || profile === "storm" ? 42 + (index % 4) * 8 : 22 + (index % 5) * 8),
      trail: 38 + (index % 5) * 12,
      depth: big(40),
      arc: typo.arcOverride ?? s * (profile === "bend" || profile === "cascade" ? 80 : 30 + (index % 4) * 10),
      bulge: typo.bulgeOverride ?? s * (profile === "explode" ? 90 : 20 + (index % 5) * 12),
      perspective: typo.perspectiveOverride ?? s * (35 + (index % 5) * 10),
      slice: typo.sliceOverride ?? (profile === "shred" || profile === "wreck" ? 85 + (index % 3) * 8 : 30 + (index % 5) * 10),
      spin: typo.spinOverride ?? s * (profile === "vortex" ? 70 : 20 + (index % 4) * 8),
      ripple: typo.rippleOverride ?? s * (profile === "cascade" ? 80 : 30 + (index % 5) * 9),
      blockShift: typo.blockShiftOverride ?? (profile === "shred" ? 100 + (index % 3) * 10 : (index % 4) * 20),
      fisheye: typo.fisheyeOverride ?? s * (profile === "vortex" || profile === "explode" ? 80 : 25 + (index % 4) * 10),
      strokeWidth: typo.strokeWidthOverride ?? (1 + (index % 4) * 2),
      strokeOffset: index % 3 === 0 ? 4 : 0,
      outlineLayers: typo.outlineLayersOverride ?? (1 + (index % 3)),
      outlineGap: typo.outlineGapOverride ?? (4 + (index % 3) * 2),
      strokeBreak: typo.strokeBreakOverride ?? (profile === "wreck" || profile === "shred" ? 60 : 20 + (index % 5) * 6),
      inlineCut: typo.inlineCutOverride ?? (profile === "wreck" ? 35 : 0),
      holePunch: typo.holePunchOverride ?? (profile === "wreck" || profile === "explode" ? 40 + (index % 3) * 10 : 0),
      pixelate: typo.pixelateOverride ?? (index % 4 === 0 ? 2 : 1),
      roughen: typo.roughenOverride ?? (profile === "wreck" || profile === "storm" ? 55 + (index % 3) * 12 : 20 + (index % 4) * 8),
      dotSize: 16,
      dotSpacing: 10,
      dotDropout: 10,
      dotJitter: 4,
      edgeImpulse: typo.edgeImpulseOverride ?? 45 + (index % 5) * 12,
      edgeClump: typo.edgeClumpOverride ?? (profile === "splatter" ? 65 : 25 + (index % 4) * 10),
      edgeDotSize: 12,
      edgeSpread: 32 + (index % 4) * 8,
      edgeBreak: 45 + (index % 5) * 10,
      glow: 35 + (index % 4) * 12,
      textureAmount: 55 + (index % 5) * 12,
      filterAmount: 60 + (index % 5) * 12,
      filterBlur: index % 4 === 0 ? 4 : 0,
      filterContrast: 110 + (index % 5) * 12,
      filterFeedback: typo.filterFeedbackOverride ?? (index % 3 === 0 ? 35 : 0),
      overlayDensity: 0,
      lineWork: 0,
      patternScale: 10 + (index % 6) * 4,
      fillAlpha: 100,
      threeDepth: 0,
      threeBend: 0,
      threeSkew: 0,
      threeRotateX: 0,
      threeRotateY: 0,
      threeRotateZ: 0,
      threeZoom: 100,
      threePerspective: 52,
      threeExtrude: 0,
      threeRelief: 0,
      threeLight: 52,
      vectorPull: typo.vectorPullOverride ?? (profile === "explode" ? 80 * s : 0),
      orbitWarp: typo.orbitWarpOverride ?? (profile === "vortex" ? 90 * s : 0),
      tunnelWarp: typo.tunnelWarpOverride ?? (profile === "explode" ? 70 * s : 0),
      fanWarp: typo.fanWarpOverride ?? (profile === "cascade" ? 80 * s : 0),
      impulseField: typo.impulseField ?? 60 + (index % 5) * 10,
      impulseBend: 70,
      impulseBit: typo.impulseBit ?? 40 + (index % 4) * 14,
      impulseSparks: typo.impulseSparks ?? (profile === "flicker" || profile === "splatter" ? 80 : 40 + (index % 5) * 10),
      impulseJump: typo.impulseJump ?? (profile === "flicker" || profile === "explode" ? 70 : 30 + (index % 4) * 10),
      impulseDebris: typo.impulseDebris ?? (profile === "wreck" || profile === "explode" ? 80 : 30 + (index % 5) * 9),
      impulseTopo: typo.impulseTopo ?? 0,
      impulseBoot: typo.impulseBoot ?? 0,
      impulseReadability: 60,
      impulseRays: typo.impulseRays ?? (profile === "explode" ? 90 : 0),
      impulseRings: typo.impulseRings ?? (profile === "vortex" ? 85 : 0),
      impulseTicks: typo.impulseTicks ?? 0,
      layoutSplit: 48,
      layoutTilt: s * (index % 4) * 4,
      layoutInset: 18,
      plasticShine: 0,
      electricVoltage: typo.electricVoltage ?? 0,
      electricCurrent: typo.electricCurrent ?? 0,
      electricFrequency: typo.electricFrequency ?? 6,
      electricStatic: typo.electricStatic ?? (profile === "storm" ? 80 : 0),
      electricArcs: 0,
      electricTraces: typo.electricTraces ?? 0,
      electricNeon: typo.electricNeon ?? (profile === "flicker" ? 60 : 0),
      electricOverload: profile === "explode" ? 90 : 0,
    },
    fx: {
      fillMode: typo.fillMode,
      strokeMode: KIN_EXTRA_STROKE[index % KIN_EXTRA_STROKE.length],
      strokeAlign: index % 2 ? "center" : "outside",
      textureMode: KIN_EXTRA_TEXTURE[index % KIN_EXTRA_TEXTURE.length],
      filterMode: KIN_EXTRA_FILTER[index % KIN_EXTRA_FILTER.length],
      dotBodyMode: "full",
      threeMode: "none",
      layoutMode: KIN_EXTRA_LAYOUT[index % KIN_EXTRA_LAYOUT.length],
      electricMode: typo.electricMode ?? (profile === "storm" ? "static" : profile === "flicker" ? "neon" : "off"),
      impulseMode: typo.impulseMode ?? KIN_EXTRA_IMPULSE[index % KIN_EXTRA_IMPULSE.length],
      strokeColor: palette[2],
      microText: "",
    },
    colors: palette,
    handles: [
      { x: 0.08 + (index % 3) * 0.02, y: 0.16 + (index % 4) * 0.03 },
      { x: 0.92 - (index % 3) * 0.02, y: 0.16 + (index % 4) * 0.03 },
      { x: 0.92 - (index % 3) * 0.02, y: 0.84 - (index % 4) * 0.03 },
      { x: 0.08 + (index % 3) * 0.02, y: 0.84 - (index % 4) * 0.03 },
    ],
    letterEdits: {},
    cellEdits: {},
  };
  presetLabels[name] = label;
});

const RETRO_INK_PALETTES = [
  ["#f7f5ee", "#000000", "#f7f5ee", "#000000"],
  ["#f1f0ea", "#020202", "#f1f0ea", "#060606"],
  ["#ffffff", "#111111", "#ffffff", "#000000"],
  ["#e8e6dc", "#000000", "#e8e6dc", "#090909"],
  ["#0a0a0a", "#f2f0e8", "#0a0a0a", "#f2f0e8"],
];

function makeRetroGraphicStroke(mode, points, options = {}) {
  return {
    mode,
    color: options.color || "#f6f4ee",
    weight: options.weight ?? 2.5,
    nodeSize: options.nodeSize ?? 6,
    jitter: options.jitter ?? 34,
    dash: options.dash ?? 34,
    seed: options.seed ?? 9001,
    points: points.map(([u, v]) => ({ u, v })),
  };
}

function retroPulsePath(y, phase = 0, points = 9, amp = 0.055, start = 0.16, end = 0.86) {
  return Array.from({ length: points }, (_, i) => {
    const t = i / Math.max(1, points - 1);
    const step = i % 2 ? 1 : -1;
    const snap = Math.sin((i + phase) * 1.73) > 0 ? 0.026 : -0.018;
    return [
      start + (end - start) * t,
      y + step * amp * (0.45 + (i % 3) * 0.26) + snap,
    ];
  });
}

function retroDustLine(y, phase = 0, points = 16, start = 0.12, end = 0.9) {
  return Array.from({ length: points }, (_, i) => {
    const t = i / Math.max(1, points - 1);
    return [
      start + (end - start) * t,
      y + Math.sin((i + phase) * 1.2) * 0.018 + ((i + phase) % 5 === 0 ? 0.03 : 0),
    ];
  });
}

function retroStarPoints(seed = 0) {
  return [
    [0.2 + (seed % 3) * 0.035, 0.34],
    [0.22, 0.36],
    [0.24, 0.32],
    [0.47 + (seed % 4) * 0.035, 0.41],
    [0.49, 0.38],
    [0.52, 0.44],
    [0.76 - (seed % 3) * 0.026, 0.58],
    [0.78, 0.55],
    [0.81, 0.61],
  ];
}

function makeRetroGraphicSet(index, family) {
  const seed = 2400 + index * 113;
  const y = 0.39 + (index % 5) * 0.035;
  const main = retroPulsePath(y, index * 0.7, 10 + (index % 4), 0.045 + (index % 3) * 0.01);
  const lower = retroPulsePath(y + 0.18, index * 0.53, 8 + (index % 3), 0.032, 0.2, 0.82);
  const upper = retroDustLine(y - 0.13, index, 14 + (index % 5), 0.14, 0.88);
  const strokes = [];

  if (family === "rail") {
    strokes.push(makeRetroGraphicStroke("trace", upper, { weight: 1.5, nodeSize: 4, jitter: 18, dash: 52, seed }));
    strokes.push(makeRetroGraphicStroke("impulse", main, { weight: 2.3, nodeSize: 5, jitter: 36, dash: 26, seed: seed + 1 }));
    strokes.push(makeRetroGraphicStroke("node", lower, { weight: 1.7, nodeSize: 5, jitter: 12, dash: 42, seed: seed + 2 }));
  } else if (family === "burst") {
    strokes.push(makeRetroGraphicStroke("impulse", main, { weight: 2.8, nodeSize: 7, jitter: 50, dash: 24, seed }));
    strokes.push(makeRetroGraphicStroke("star", retroStarPoints(index), { weight: 2.1, nodeSize: 8, jitter: 22, seed: seed + 3 }));
    strokes.push(makeRetroGraphicStroke("packet", retroDustLine(y + 0.12, index, 20, 0.16, 0.86), { weight: 1.3, nodeSize: 4, jitter: 44, seed: seed + 4 }));
  } else if (family === "terminal") {
    strokes.push(makeRetroGraphicStroke("packet", retroDustLine(0.22 + (index % 4) * 0.12, index, 28, 0.08, 0.92), { weight: 1.1, nodeSize: 3, jitter: 18, seed }));
    strokes.push(makeRetroGraphicStroke("packet", retroDustLine(0.72 - (index % 3) * 0.08, index + 3, 26, 0.1, 0.88), { weight: 1.1, nodeSize: 3, jitter: 18, seed: seed + 1 }));
    strokes.push(makeRetroGraphicStroke("trace", main, { weight: 1.9, nodeSize: 4, jitter: 24, dash: 20, seed: seed + 2 }));
  } else if (family === "comet") {
    strokes.push(makeRetroGraphicStroke("impulse", retroPulsePath(y, index, 13, 0.06, 0.08, 0.92), { weight: 3.1, nodeSize: 6, jitter: 58, dash: 18, seed }));
    strokes.push(makeRetroGraphicStroke("trace", retroPulsePath(y + 0.105, index + 2, 9, 0.026, 0.24, 0.9), { weight: 1.4, nodeSize: 3, jitter: 16, dash: 64, seed: seed + 5 }));
    strokes.push(makeRetroGraphicStroke("star", [[0.18, y], [0.2, y + 0.02], [0.22, y - 0.02], [0.86, y + 0.04], [0.88, y], [0.9, y + 0.08]], { weight: 2, nodeSize: 7, seed: seed + 6 }));
  } else {
    strokes.push(makeRetroGraphicStroke("node", retroPulsePath(y - 0.04, index, 8, 0.03, 0.18, 0.82), { weight: 1.6, nodeSize: 6, jitter: 14, dash: 34, seed }));
    strokes.push(makeRetroGraphicStroke("impulse", main, { weight: 2.4, nodeSize: 5, jitter: 38, dash: 28, seed: seed + 7 }));
    strokes.push(makeRetroGraphicStroke("packet", retroDustLine(y + 0.21, index + 4, 18, 0.16, 0.84), { weight: 1.2, nodeSize: 4, jitter: 28, seed: seed + 8 }));
  }
  return strokes;
}

function makeRetroBrushStrokes(index, mode = "smear") {
  const s = index % 2 ? -1 : 1;
  const base = [
    [0.28, 0.47, 22 * s, -9],
    [0.4, 0.43, -18 * s, 16],
    [0.54, 0.52, 28 * s, -14],
    [0.68, 0.48, -24 * s, 18],
    [0.78, 0.55, 16 * s, -12],
  ];
  return base.slice(0, 3 + (index % 3)).map(([u, v, dx, dy], i) => ({
    u,
    v: v + (i % 2 ? 0.045 : -0.025),
    dx,
    dy,
    size: 16 + (index % 4) * 4,
    strength: 58 + (index % 5) * 7,
    mode,
  }));
}

function makeRetroLetterEdits(text, index) {
  const edits = {};
  [...text.replace(/\r/g, "").replace(/\n/g, "")].forEach((letter, letterIndex) => {
    if (letter === " ") return;
    const s = (letterIndex + index) % 2 ? -1 : 1;
    const jumpPattern = [-24, 18, -10, 32, -30, 8, 22, -16, 12, -26];
    const side = 12 + ((letterIndex + index) % 4) * 7;
    edits[letterIndex] = {
      x: s * (6 + ((letterIndex + index) % 3) * 5),
      y: jumpPattern[(letterIndex + index) % jumpPattern.length],
      scale: 86 + ((letterIndex * 17 + index * 9) % 34),
      rotate: s * (3 + ((letterIndex + index) % 5) * 3),
      wave: s * (12 + ((letterIndex + index) % 4) * 8),
      twist: s * (18 + ((letterIndex + index) % 5) * 9),
      pinch: -12 + ((letterIndex + index) % 5) * 8,
      points: {
        left: { x: -side * s, y: s * 5 },
        top: { x: s * 8, y: -side * 0.85 },
        right: { x: side * 0.9 * s, y: -s * 7 },
        bottom: { x: -s * 6, y: side * 0.65 },
        center: { x: s * 4, y: -s * 2 },
        inner: { x: -s * side * 0.35, y: side * 0.22 },
      },
    };
  });
  return edits;
}

const retroInkPresetRecipes = [
  ["retroink01", "Mono pulse route 01", "Arial Black", "rail", "securitypulse", "signal", "retro-bands", "field", "busgrid", "photocopy", "threshold", "broken", "solid", "terminal", "smear"],
  ["retroink02", "Mono pulse route 02", "Russo One", "burst", "typequake", "electric", "retro-bursts", "spark", "corona", "toner", "xerox", "ribbon", "solid", "free", "spark"],
  ["retroink03", "Mono pulse route 03", "Tektur", "terminal", "signalstairs", "slabs", "retro-terminal", "mono", "scope", "pixelgrid", "lcd", "boxed", "scan", "terminal", "push"],
  ["retroink04", "Mono pulse route 04", "Unbounded", "comet", "edgepull", "magnet", "retro-comet", "full", "iontrail", "dither", "threshold", "tube", "solid", "security", "charge"],
  ["retroink05", "Mono pulse route 05", "Rubik Mono One", "node", "liquidsides", "plasma", "retro-snow", "field", "static", "halftone", "crt", "double", "dotbody", "free", "jitter"],
  ["retroink06", "Mono pulse route 06", "IBM Plex Mono", "rail", "electricbody", "capacitor", "retro-dust", "contour", "busgrid", "barcode", "threshold", "beads", "matrix", "pcb", "pinch"],
  ["retroink07", "Mono pulse route 07", "Stalinist One", "burst", "securitypulse", "fold", "retro-all", "full", "overload", "photocopy", "xerox", "broken", "solid", "poster", "burn"],
  ["retroink08", "Mono pulse route 08", "Impact", "comet", "typequake", "vortex", "retro-signal", "spark", "corona", "dotfield", "threshold", "ribbon", "transparent", "rave", "twirl"],
  ["retroink09", "Mono pulse route 09", "Jura", "terminal", "signalstairs", "zslant", "retro-terminal", "mono", "scope", "thermal", "lcd", "boxed", "solid", "browser", "smear"],
  ["retroink10", "Mono pulse route 10", "Geologica", "node", "edgepull", "tunnel", "retro-dust", "field", "iontrail", "dither", "crt", "tube", "solid", "free", "spark"],
  ["retroink11", "Mono pulse route 11", "Kelly Slab", "rail", "liquidsides", "curl", "retro-bands", "contour", "static", "security", "xerox", "double", "solid", "minidisc", "pull"],
  ["retroink12", "Mono pulse route 12", "Oswald", "burst", "electricbody", "electric", "retro-bursts", "full", "overload", "photocopy", "threshold", "broken", "dotbody", "free", "charge"],
  ["retroink13", "Mono pulse route 13", "Roboto Condensed", "terminal", "securitypulse", "signal", "retro-snow", "mono", "busgrid", "pixelgrid", "lcd", "beads", "scan", "terminal", "push"],
  ["retroink14", "Mono pulse route 14", "Montserrat Alternates", "comet", "signalstairs", "ribbon", "retro-comet", "spark", "scope", "barcode", "threshold", "boxed", "solid", "vhs", "smear"],
  ["retroink15", "Mono pulse route 15", "Golos Text", "node", "edgepull", "magnet", "retro-signal", "field", "corona", "toner", "xerox", "tube", "solid", "tag", "jitter"],
  ["retroink16", "Mono pulse route 16", "Press Start 2P", "rail", "typequake", "slabs", "retro-all", "full", "static", "dither", "threshold", "ribbon", "solid", "arcade", "burn"],
  ["retroink17", "Mono pulse route 17", "Noto Sans", "burst", "liquidsides", "plasma", "retro-bursts", "contour", "iontrail", "halftone", "crt", "double", "solid", "free", "twirl"],
  ["retroink18", "Mono pulse route 18", "Cormorant Garamond", "terminal", "electricbody", "capacitor", "retro-terminal", "mono", "busgrid", "photocopy", "lcd", "broken", "scan", "security", "charge"],
];

const RETRO_INK_BASE_TEXT = "линии\nтока";
const retroInkPresetNames = retroInkPresetRecipes.map(([name]) => name);

retroInkPresetRecipes.forEach(([name, label, font, graphFamily, charMode, threeMode, graphicMode, impulseMode, electricMode, textureMode, filterMode, strokeMode, fillMode, layoutMode, brushMode], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = RETRO_INK_PALETTES[index % RETRO_INK_PALETTES.length];
  const inverse = index % RETRO_INK_PALETTES.length === 4;
  const text = RETRO_INK_BASE_TEXT;
  const fontSize = 108 + (index % 6) * 9 + (text.length < 9 ? 18 : 0);
  presets[name] = {
    text,
    font,
    values: {
      fontSize,
      fontWeight: font === "Courier New" ? 900 : 920,
      tracking: -18 + (index % 5) * 5,
      italic: s * (index % 4) * 2,
      wave: s * (16 + (index % 5) * 9),
      frequency: Number((2.6 + (index % 4) * 0.55).toFixed(1)),
      twist: s * (22 + (index % 6) * 8),
      shear: -s * (18 + (index % 5) * 7),
      pinch: s * (index % 3 === 0 ? 18 : -12),
      jitter: 10 + (index % 6) * 7,
      trail: index % 3 === 0 ? 34 : 12 + (index % 5) * 5,
      depth: 20 + (index % 4) * 14,
      arc: s * (14 + (index % 5) * 9),
      bulge: s * (index % 4 === 0 ? 48 : 12 + (index % 4) * 10),
      perspective: s * (10 + (index % 4) * 9),
      slice: index % 3 === 0 ? 54 : 12 + (index % 5) * 8,
      spin: s * (index % 4 === 0 ? 24 : 6 + (index % 5) * 5),
      ripple: s * (24 + (index % 4) * 9),
      blockShift: index % 4 === 2 ? 62 : 8 + (index % 5) * 9,
      fisheye: s * (index % 3 === 1 ? 42 : 8 + (index % 4) * 8),
      vectorPull: graphFamily === "comet" ? 82 * s : graphFamily === "burst" ? 48 * s : 0,
      orbitWarp: graphFamily === "node" ? 58 * s : index % 5 === 0 ? 36 * s : 0,
      tunnelWarp: threeMode === "tunnel" ? 90 : index % 6 === 3 ? 36 : 0,
      fanWarp: graphFamily === "rail" ? 38 * s : 0,
      charLetterStagger: 54 + (index % 6) * 12,
      charWidthFlux: 28 + (index % 5) * 17,
      charEdgePull: s * (34 + (index % 6) * 14),
      charCoreLock: 56 + (index % 4) * 10,
      charSignalTear: 18 + (index % 7) * 13,
      charGlyphTension: s * (42 + (index % 5) * 18),
      charBaselineDrift: s * (18 + (index % 4) * 14),
      charCounterPull: s * (index % 2 ? -34 : 26),
      charEdgeRipple: 24 + (index % 6) * 16,
      charStemStretch: s * (20 + (index % 5) * 18),
      charPhase: (index * 29) % 360,
      charFragment: index % 4 === 1 ? 62 : 8 + (index % 4) * 12,
      charGravity: index % 3 === 0 ? 28 * s : 0,
      charContourInflate: s * (26 + (index % 6) * 16),
      charTerminalDrag: s * (graphFamily === "terminal" ? 120 : 24 + (index % 5) * 16),
      charCounterTwist: s * (18 + (index % 5) * 20),
      charLetterRotate: s * (12 + (index % 4) * 12),
      charStepQuantize: graphFamily === "terminal" || font === "Courier New" ? 82 : 18 + (index % 4) * 14,
      charRouteBend: s * (26 + (index % 5) * 22),
      charImpulseAngle: (index * 41) % 360,
      charInkSpread: graphFamily === "burst" ? 96 : s * (18 + (index % 5) * 13),
      threeDepth: threeMode === "none" ? 0 : 46 + (index % 6) * 22,
      threeBend: threeMode === "none" ? 0 : s * (24 + (index % 5) * 24),
      threeSkew: threeMode === "none" ? 0 : -s * (16 + (index % 4) * 18),
      threeRotateX: threeMode === "none" ? 0 : s * (index % 3) * 5,
      threeRotateY: threeMode === "none" ? 0 : -s * (8 + (index % 4) * 6),
      threeRotateZ: threeMode === "none" ? 0 : s * (index % 3) * 3,
      threeZoom: 100,
      threePerspective: 46 + (index % 4) * 8,
      threeExtrude: threeMode === "none" ? 0 : 12 + (index % 5) * 10,
      threeRelief: threeMode === "none" ? 0 : 10 + (index % 4) * 9,
      threeLight: 54 + (index % 4) * 8,
      fillAlpha: fillMode === "transparent" ? 0 : 100,
      patternScale: 8 + (index % 5) * 5,
      strokeWidth: 2 + (index % 5) * 2,
      strokeOffset: index % 4 === 0 ? 6 : 0,
      outlineLayers: index % 5 === 0 ? 2 : 1,
      outlineGap: 4 + (index % 3) * 2,
      strokeBreak: strokeMode === "broken" ? 46 + (index % 4) * 10 : 10 + (index % 5) * 8,
      inlineCut: graphFamily === "terminal" ? 18 + (index % 4) * 10 : 0,
      holePunch: graphFamily === "burst" ? 18 + (index % 3) * 12 : 0,
      pixelate: font === "Courier New" || graphFamily === "terminal" ? 2 : 1,
      roughen: 32 + (index % 6) * 10,
      dotSize: 16 + (index % 5) * 3,
      dotSpacing: 9 + (index % 4) * 2,
      dotDropout: 4 + (index % 5) * 3,
      dotJitter: 1 + (index % 4),
      edgeImpulse: 34 + (index % 6) * 13,
      edgeClump: graphFamily === "burst" ? 54 : 18 + (index % 5) * 10,
      edgeDotSize: 10 + (index % 4) * 3,
      edgeSpread: 24 + (index % 5) * 8,
      edgeBreak: 26 + (index % 5) * 10,
      glow: inverse ? 0 : 10 + (index % 4) * 8,
      textureAmount: 42 + (index % 6) * 11,
      filterAmount: 54 + (index % 5) * 12,
      filterBlur: index % 5 === 2 ? 2 : 0,
      filterContrast: 120 + (index % 4) * 18,
      filterFeedback: index % 4 === 1 ? 32 : 0,
      overlayDensity: graphFamily === "terminal" ? 52 : 0,
      lineWork: graphFamily === "rail" || graphFamily === "terminal" ? 48 + (index % 4) * 9 : 0,
      graphicDensity: 44 + (index % 5) * 12,
      graphicLineWeight: graphFamily === "burst" ? 2.8 : 1.5 + (index % 4) * 0.55,
      graphicPulse: 56 + (index % 6) * 12,
      graphicJitter: 18 + (index % 6) * 12,
      graphicLength: 72 + (index % 6) * 14,
      graphicSpread: 20 + (index % 5) * 10,
      graphicStep: 7 + (index % 5) * 3,
      graphicGlow: inverse ? 0 : index % 4 === 0 ? 18 : 0,
      graphicDash: 18 + (index % 6) * 8,
      graphicDrift: index % 3 === 0 ? 18 : 0,
      graphicNodeSize: 3 + (index % 5),
      layoutSplit: 36 + (index % 5) * 8,
      layoutTilt: s * (index % 4) * 3,
      layoutInset: 12 + (index % 4) * 4,
      plasticShine: 0,
      electricVoltage: electricMode === "off" ? 0 : 42 + (index % 6) * 14,
      electricCurrent: electricMode === "off" ? 0 : 36 + (index % 5) * 18,
      electricFrequency: 5 + (index % 5) * 2,
      electricStatic: electricMode === "static" || graphFamily === "terminal" ? 62 : 18 + (index % 4) * 10,
      electricArcs: electricMode === "corona" || electricMode === "overload" ? 58 + (index % 4) * 12 : 0,
      electricTraces: electricMode === "busgrid" || electricMode === "scope" ? 64 + (index % 5) * 12 : 0,
      electricNeon: 0,
      electricOverload: electricMode === "overload" ? 88 : 0,
      impulseField: 44 + (index % 6) * 12,
      impulseBend: 48 + (index % 5) * 11,
      impulseBit: 30 + (index % 5) * 13,
      impulseSparks: graphFamily === "burst" ? 82 : 22 + (index % 5) * 10,
      impulseJump: 28 + (index % 5) * 12,
      impulseDebris: graphFamily === "terminal" ? 48 : 20 + (index % 4) * 12,
      impulseTopo: impulseMode === "contour" ? 72 : 0,
      impulseBoot: font === "Courier New" ? 58 : 0,
      impulseReadability: 78,
      impulseRays: graphFamily === "burst" ? 74 : 0,
      impulseRings: threeMode === "vortex" || threeMode === "tunnel" ? 62 : 0,
      impulseTicks: graphFamily === "terminal" ? 84 : 0,
    },
    fx: {
      fillMode,
      strokeMode,
      strokeAlign: index % 3 === 0 ? "outside" : index % 3 === 1 ? "center" : "inside",
      textureMode,
      filterMode,
      dotBodyMode: index % 2 ? "mixed" : "full",
      charMode,
      threeMode,
      layoutMode,
      electricMode,
      impulseMode,
      strokeColor: palette[2],
      microText: graphFamily === "terminal"
        ? "carrier_lost / retry_clock / boot_sequence / signal_return"
        : "impulse_trace / pulse_route / white_noise / broken_packet",
      techBoxesToggle: graphFamily === "terminal" || layoutMode === "security",
      codeLinesToggle: graphFamily === "terminal" || layoutMode === "security",
      browserStripToggle: layoutMode === "browser",
      badgesToggle: index % 4 === 0,
      registrationToggle: graphFamily === "rail",
      graphicPreset: true,
      graphicMode,
      graphicBrushMode: graphFamily === "burst" ? "star" : graphFamily === "terminal" ? "packet" : graphFamily === "rail" ? "trace" : "impulse",
      graphicDrawToggle: false,
      graphicColor: palette[2],
    },
    colors: palette,
    handles: [
      { x: 0.08 + (index % 3) * 0.015, y: 0.18 + (index % 4) * 0.018 },
      { x: 0.92 - (index % 4) * 0.014, y: 0.14 + (index % 3) * 0.025 },
      { x: 0.9 - (index % 3) * 0.012, y: 0.82 - (index % 4) * 0.02 },
      { x: 0.1 + (index % 4) * 0.014, y: 0.86 - (index % 3) * 0.025 },
    ],
    letterEdits: makeRetroLetterEdits(text, index),
    cellEdits: {},
    brushStrokes: makeRetroBrushStrokes(index, brushMode),
    graphicStrokes: makeRetroGraphicSet(index, graphFamily),
  };
  presetLabels[name] = label;
});


const characterPresetPalettes = [
  ["#efede4", "#6f6e67", "#ffffff", "#171716"],
  ["#0a0b09", "#30302d", "#65f0a1", "#efede4"],
  ["#ffffff", "#6b6b66", "#b8f7ff", "#050505"],
  ["#111111", "#53534d", "#ff73cf", "#d7d7d2"],
  ["#101010", "#5d5d59", "#cfff31", "#efede4"],
  ["#efede4", "#8d8a80", "#f3dd58", "#090909"],
];

const characterPresetRecipes = [
  ["charpulse01", "Character pulse 01", "security", "securitypulse", { stagger: 94, width: 42, edge: 54, core: 64, tear: 22, tension: 74, fill: "dotbody", stroke: "beads", strokeWidth: 5, texture: "none", layout: "security", line: 74 }],
  ["charpulse02", "Character pulse 02", "signal", "securitypulse", { stagger: 72, width: 86, edge: -32, core: 58, tear: 48, tension: -60, fill: "scan", stroke: "broken", strokeWidth: 4, texture: "security", impulse: "contour", topo: 74 }],
  ["charpulse03", "Character pulse 03", "current", "securitypulse", { stagger: 118, width: 34, edge: 68, core: 72, tear: 12, tension: 92, fill: "solid", stroke: "ribbon", strokeWidth: 7, texture: "toner", electric: "iontrail", current: 96 }],
  ["charpulse04", "Character pulse 04", "phase", "securitypulse", { stagger: 82, width: 118, edge: 22, core: 50, tear: 64, tension: 36, fill: "transparent", stroke: "double", strokeWidth: 12, outline: 3, gap: 7, texture: "photocopy" }],
  ["edgepull01", "Edge pull 01", "edge map", "edgepull", { stagger: 30, width: 58, edge: 108, core: 76, tear: 0, tension: 82, fill: "solid", stroke: "tube", strokeWidth: 10, texture: "toner", three: "zslant", threeDepth: 72 }],
  ["edgepull02", "Edge pull 02", "soft error", "edgepull", { stagger: 44, width: 28, edge: -92, core: 86, tear: 18, tension: -70, fill: "transparent", stroke: "beads", strokeWidth: 9, texture: "none", dotSize: 22, dotSpacing: 12 }],
  ["edgepull03", "Edge pull 03", "contact", "edgepull", { stagger: 64, width: 74, edge: 76, core: 62, tear: 32, tension: 44, fill: "checker", stroke: "boxed", strokeWidth: 8, offset: 14, texture: "pcb", electric: "busgrid", traces: 112 }],
  ["edgepull04", "Edge pull 04", "voltage", "edgepull", { stagger: 26, width: 102, edge: 122, core: 54, tear: 56, tension: 116, fill: "gradient", stroke: "ribbon", strokeWidth: 8, texture: "halftone", impulse: "spark", sparks: 88 }],
  ["stairs01", "Signal stairs 01", "data wave", "signalstairs", { stagger: 96, width: 38, edge: 32, core: 70, tear: 118, tension: 22, fill: "matrix", stroke: "broken", strokeWidth: 5, break: 54, texture: "pixelgrid", pixel: 3, impulse: "field", ticks: 92 }],
  ["stairs02", "Signal stairs 02", "retry", "signalstairs", { stagger: 124, width: 64, edge: -24, core: 78, tear: 96, tension: -42, fill: "solid", stroke: "boxed", strokeWidth: 4, offset: 18, texture: "barcode", filter: "lcd", layout: "terminal" }],
  ["stairs03", "Signal stairs 03", "packet", "signalstairs", { stagger: 72, width: 118, edge: 56, core: 60, tear: 138, tension: 64, fill: "scan", stroke: "double", strokeWidth: 6, outline: 2, texture: "security", electric: "scope", current: 104 }],
  ["stairs04", "Signal stairs 04", "buffer", "signalstairs", { stagger: 108, width: 48, edge: 18, core: 88, tear: 126, tension: 0, fill: "transparent", stroke: "tube", strokeWidth: 13, texture: "thermal", filter: "crt", impulse: "mono", bit: 104 }],
  ["quake01", "Type quake 01", "shock", "typequake", { stagger: 116, width: 82, edge: 44, core: 0, tear: 74, tension: 78, fill: "solid", stroke: "broken", strokeWidth: 8, break: 68, texture: "photocopy", filter: "threshold", rough: 72 }],
  ["quake02", "Type quake 02", "overload", "typequake", { stagger: 136, width: 112, edge: -48, core: 0, tear: 132, tension: -92, fill: "dots", stroke: "dotted", strokeWidth: 9, texture: "dotfield", electric: "overload", overload: 118 }],
  ["quake03", "Type quake 03", "syntax", "typequake", { stagger: 92, width: 56, edge: 86, core: 18, tear: 96, tension: 118, fill: "checker", stroke: "beads", strokeWidth: 7, texture: "dither", dotSize: 20, impulse: "full", debris: 86 }],
  ["quake04", "Type quake 04", "glitch", "typequake", { stagger: 128, width: 76, edge: 26, core: 0, tear: 150, tension: 46, fill: "scan", stroke: "boxed", strokeWidth: 10, offset: 12, texture: "barcode", filter: "chromatic", feedback: 70 }],
  ["liquidchar01", "Liquid char 01", "plasma", "liquidsides", { stagger: 62, width: 94, edge: 118, core: 42, tear: 12, tension: 86, fill: "gradient", stroke: "ribbon", strokeWidth: 7, texture: "glue", three: "plasma", threeDepth: 98, threeBend: 76 }],
  ["liquidchar02", "Liquid char 02", "charge", "liquidsides", { stagger: 44, width: 128, edge: -70, core: 66, tear: 28, tension: -88, fill: "solid", stroke: "tube", strokeWidth: 12, texture: "toner", three: "ribbon", threeDepth: 78, threeBend: -64 }],
  ["liquidchar03", "Liquid char 03", "resonance", "liquidsides", { stagger: 88, width: 72, edge: 96, core: 52, tear: 44, tension: 58, fill: "transparent", stroke: "double", strokeWidth: 14, outline: 3, gap: 10, texture: "photocopy", filter: "bloom" }],
  ["liquidchar04", "Liquid char 04", "field", "liquidsides", { stagger: 70, width: 104, edge: 64, core: 74, tear: 18, tension: 112, fill: "dotbody", stroke: "beads", strokeWidth: 6, texture: "dotfield", edgeClump: 54 }],
  ["electricbody01", "Electric body 01", "impulse", "electricbody", { stagger: 76, width: 84, edge: 46, core: 80, tear: 88, tension: 74, fill: "solid", stroke: "ribbon", strokeWidth: 8, texture: "security", electric: "corona", voltage: 114, statik: 96, impulse: "full" }],
  ["electricbody02", "Electric body 02", "relay", "electricbody", { stagger: 52, width: 122, edge: -38, core: 84, tear: 66, tension: -52, fill: "transparent", stroke: "tube", strokeWidth: 12, texture: "pcb", electric: "busgrid", traces: 126, impulse: "contour", topo: 98 }],
  ["electricbody03", "Electric body 03", "static", "electricbody", { stagger: 118, width: 38, edge: 82, core: 70, tear: 116, tension: 106, fill: "dotbody", stroke: "beads", strokeWidth: 8, texture: "dotfield", electric: "static", statik: 120, impulse: "spark", sparks: 112 }],
  ["electricbody04", "Electric body 04", "arc loop", "electricbody", { stagger: 92, width: 92, edge: 104, core: 58, tear: 104, tension: 66, fill: "scan", stroke: "broken", strokeWidth: 7, break: 48, texture: "thermal", filter: "crt", electric: "short", voltage: 124, overload: 102 }],
];

characterPresetRecipes.forEach(([name, label, text, mode, recipe], index) => {
  const s = index % 2 ? -1 : 1;
  const palette = characterPresetPalettes[index % characterPresetPalettes.length];
  presets[name] = {
    text,
    font: ["Arial Black", "Impact", "Helvetica Neue", "Trebuchet MS", "Courier New"][index % 5],
    values: {
      fontSize: recipe.size || 142 + (index % 5) * 8,
      fontWeight: 900,
      tracking: recipe.tracking ?? -14 + (index % 4) * 4,
      italic: recipe.italic ?? s * (index % 4) * 3,
      wave: recipe.wave ?? s * (6 + (index % 5) * 5),
      frequency: Number((2.3 + (index % 6) * 0.7).toFixed(1)),
      twist: recipe.twist ?? s * (10 + (index % 5) * 10),
      shear: recipe.shear ?? -s * (12 + (index % 4) * 12),
      pinch: recipe.pinch ?? s * (-6 + (index % 5) * 8),
      jitter: recipe.jitter ?? 4 + (index % 6) * 5,
      trail: recipe.trail ?? (mode === "typequake" ? 42 : 10 + (index % 4) * 8),
      depth: recipe.depth ?? 16 + (index % 5) * 10,
      arc: recipe.arc ?? s * (index % 5) * 12,
      bulge: recipe.bulge ?? s * (8 + (index % 5) * 9),
      perspective: recipe.perspective ?? s * (index % 5) * 9,
      slice: recipe.slice ?? (mode === "signalstairs" || mode === "typequake" ? 36 + (index % 4) * 12 : (index % 3) * 6),
      spin: recipe.spin ?? s * (index % 4) * 6,
      ripple: recipe.ripple ?? s * (mode === "liquidsides" ? 54 : 18 + (index % 4) * 8),
      blockShift: recipe.blockShift ?? (mode === "signalstairs" ? 48 + (index % 3) * 18 : 0),
      fisheye: recipe.fisheye ?? s * (index % 4) * 8,
      vectorPull: recipe.vectorPull ?? (mode === "electricbody" ? s * 64 : 0),
      orbitWarp: recipe.orbitWarp ?? (mode === "liquidsides" ? s * 42 : 0),
      tunnelWarp: recipe.tunnelWarp ?? 0,
      fanWarp: recipe.fanWarp ?? (mode === "signalstairs" ? s * 38 : 0),
      charLetterStagger: recipe.stagger,
      charWidthFlux: recipe.width,
      charEdgePull: recipe.edge,
      charCoreLock: recipe.core,
      charSignalTear: recipe.tear,
      charGlyphTension: recipe.tension,
      charBaselineDrift: recipe.baseline ?? s * (mode === "signalstairs" ? 54 : 12 + (index % 5) * 10),
      charCounterPull: recipe.counter ?? (mode === "edgepull" || mode === "liquidsides" ? s * (34 + (index % 4) * 14) : s * (index % 4) * 14),
      charEdgeRipple: recipe.edgeRipple ?? (mode === "liquidsides" ? 92 : mode === "edgepull" ? 62 : mode === "typequake" ? 44 : 18 + (index % 5) * 9),
      charStemStretch: recipe.stem ?? s * (mode === "securitypulse" ? 48 : mode === "electricbody" ? 62 : 18 + (index % 5) * 12),
      charPhase: recipe.phase ?? (index * 29) % 360,
      charFragment: recipe.fragment ?? (mode === "typequake" || mode === "signalstairs" ? 72 + (index % 4) * 16 : mode === "electricbody" ? 44 : 0),
      charGravity: recipe.gravity ?? (mode === "liquidsides" ? s * 54 : mode === "typequake" ? s * 34 : 0),
      charContourInflate: recipe.contourInflate ?? (mode === "edgepull" ? s * 92 : mode === "liquidsides" ? s * 74 : mode === "electricbody" ? s * 58 : s * (index % 4) * 16),
      charTerminalDrag: recipe.terminalDrag ?? (mode === "signalstairs" || mode === "electricbody" ? 74 + (index % 4) * 16 : s * (index % 5) * 14),
      charCounterTwist: recipe.counterTwist ?? (mode === "edgepull" ? s * 46 : mode === "liquidsides" ? s * 62 : s * (index % 4) * 18),
      charLetterRotate: recipe.letterRotate ?? (mode === "typequake" ? s * 46 : mode === "securitypulse" ? s * 22 : s * (index % 4) * 8),
      charStepQuantize: recipe.stepQuantize ?? (mode === "signalstairs" ? 92 + (index % 3) * 18 : mode === "typequake" ? 64 : 0),
      charRouteBend: recipe.routeBend ?? (mode === "liquidsides" ? s * 88 : mode === "signalstairs" ? s * 54 : s * (index % 5) * 14),
      charImpulseAngle: recipe.impulseAngle ?? (index * 37) % 360,
      charInkSpread: recipe.inkSpread ?? (mode === "edgepull" ? 42 : mode === "liquidsides" ? 68 : mode === "electricbody" ? 36 : 0),
      strokeWidth: recipe.strokeWidth ?? 0,
      strokeOffset: recipe.offset ?? 0,
      outlineLayers: recipe.outline ?? 1,
      outlineGap: recipe.gap ?? 4,
      strokeBreak: recipe.break ?? 0,
      pixelate: recipe.pixel ?? 1,
      roughen: recipe.rough ?? 20 + (index % 5) * 8,
      dotSize: recipe.dotSize ?? 16,
      dotSpacing: recipe.dotSpacing ?? 10,
      dotDropout: recipe.dotDropout ?? 6,
      dotJitter: recipe.dotJitter ?? 3,
      edgeImpulse: recipe.edgeImpulse ?? (mode === "edgepull" ? 24 + (index % 4) * 14 : 0),
      edgeClump: recipe.edgeClump ?? 0,
      edgeDotSize: 13,
      edgeSpread: 24,
      edgeBreak: 32,
      textureAmount: recipe.textureAmount ?? 42 + (index % 5) * 10,
      filterAmount: recipe.filter ? 64 : 0,
      filterBlur: recipe.filter === "bloom" ? 9 : 0,
      filterContrast: recipe.filter === "threshold" ? 178 : 112,
      filterFeedback: recipe.feedback ?? 0,
      overlayDensity: recipe.overlay ?? (recipe.layout === "security" ? 58 : 0),
      lineWork: recipe.line ?? 0,
      threeDepth: recipe.threeDepth ?? 0,
      threeBend: recipe.threeBend ?? 0,
      threeSkew: recipe.three ? 44 + (index % 4) * 10 : 0,
      threeRotateX: recipe.three ? s * (4 + (index % 3) * 4) : 0,
      threeRotateY: recipe.three ? s * (10 + (index % 3) * 8) : 0,
      threeRotateZ: 0,
      threeZoom: 100,
      threePerspective: 52,
      threeExtrude: recipe.three ? 18 + (index % 4) * 8 : 0,
      threeRelief: recipe.three ? 18 + (index % 3) * 9 : 0,
      threeLight: 64,
      impulseField: recipe.field ?? (recipe.impulse ? 62 : 0),
      impulseBend: 64,
      impulseBit: recipe.bit ?? 0,
      impulseSparks: recipe.sparks ?? 0,
      impulseJump: recipe.jump ?? (mode === "typequake" ? 48 : 0),
      impulseDebris: recipe.debris ?? 0,
      impulseTopo: recipe.topo ?? 0,
      impulseBoot: recipe.boot ?? 0,
      impulseReadability: 82,
      impulseRays: recipe.rays ?? 0,
      impulseRings: recipe.rings ?? 0,
      impulseTicks: recipe.ticks ?? 0,
      layoutSplit: 48,
      layoutTilt: s * (index % 4),
      layoutInset: 16,
      electricVoltage: recipe.voltage ?? 0,
      electricCurrent: recipe.current ?? 0,
      electricFrequency: 7,
      electricStatic: recipe.statik ?? 0,
      electricTraces: recipe.traces ?? 0,
      electricNeon: recipe.neon ?? 0,
      electricOverload: recipe.overload ?? 0,
    },
    fx: {
      fillMode: recipe.fill,
      strokeMode: recipe.stroke,
      strokeAlign: "outside",
      textureMode: recipe.texture,
      filterMode: recipe.filter || "none",
      dotBodyMode: "mixed",
      charMode: mode,
      threeMode: recipe.three || "none",
      layoutMode: recipe.layout || "free",
      electricMode: recipe.electric || "off",
      impulseMode: recipe.impulse || "off",
      strokeColor: palette[2],
      microText: "character_distortion / impulse_edge / readable_core / signal_tear",
      techBoxesToggle: recipe.layout === "security" || recipe.layout === "terminal",
      codeLinesToggle: recipe.layout === "security" || recipe.layout === "terminal",
      browserStripToggle: false,
      badgesToggle: recipe.layout === "security",
      registrationToggle: recipe.layout === "security" || index % 3 === 0,
    },
    colors: palette,
    handles: [
      { x: 0.08 + (index % 3) * 0.018, y: 0.2 + (index % 4) * 0.018 },
      { x: 0.91 - (index % 3) * 0.014, y: 0.16 + (index % 4) * 0.016 },
      { x: 0.9 - (index % 4) * 0.012, y: 0.8 - (index % 4) * 0.016 },
      { x: 0.09 + (index % 3) * 0.014, y: 0.82 - (index % 4) * 0.018 },
    ],
    letterEdits: {},
    cellEdits: mode === "signalstairs" || mode === "typequake" ? generatedCellEdits(index + 120) : {},
  };
  presetLabels[name] = label;
});

function safePresetId(name) {
  const source = (name || "preset").trim().toLowerCase();
  return source
    .replace(/[^a-z0-9а-яё_-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42) || `preset-${Date.now()}`;
}

function userPresetKey(id) {
  return `custom:${id}`;
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeUserPresetEntry(entry, fallbackId = "imported") {
  if (!isPlainObject(entry)) return null;
  const label = typeof entry.label === "string" && entry.label
    ? entry.label.slice(0, 80)
    : typeof entry.name === "string"
      ? entry.name.slice(0, 80)
      : "imported preset";
  const id = safePresetId(typeof entry.id === "string" ? entry.id : label || fallbackId);
  const snapshotRaw = isPlainObject(entry.snapshot) ? entry.snapshot : isPlainObject(entry) ? entry : null;
  if (!snapshotRaw) return null;
  return {
    id,
    label,
    createdAt: typeof entry.createdAt === "string" ? entry.createdAt : new Date().toISOString(),
    snapshot: snapshotRaw,
  };
}

function loadUserPresets() {
  try {
    const raw = window.localStorage.getItem(USER_PRESET_STORAGE_KEY);
    if (!raw) {
      userPresets = {};
      return;
    }
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      userPresets = {};
      return;
    }
    const clean = {};
    Object.entries(parsed).forEach(([key, value]) => {
      const sanitized = sanitizeUserPresetEntry(value, key);
      if (sanitized) clean[sanitized.id] = sanitized;
    });
    userPresets = clean;
  } catch (error) {
    console.warn("user presets corrupted, resetting", error);
    userPresets = {};
    try {
      window.localStorage.removeItem(USER_PRESET_STORAGE_KEY);
    } catch (_) {}
  }
}

function persistUserPresets() {
  window.localStorage.setItem(USER_PRESET_STORAGE_KEY, JSON.stringify(userPresets));
}

function saveCurrentUserPreset() {
  const label = (controls.userPresetName.value || controls.presetSelect.value || "custom preset").replace(/^custom:/, "").trim();
  const id = safePresetId(label);
  userPresets[id] = {
    id,
    label: label || id,
    createdAt: new Date().toISOString(),
    snapshot: captureDesignSnapshot(),
  };
  persistUserPresets();
  syncPresetGrid(userPresetKey(id));
  setStatus(`preset saved: ${userPresets[id].label}`);
}

function exportCurrentUserPreset() {
  const selected = controls.presetSelect.value;
  const selectedId = selected.startsWith("custom:") ? selected.slice(7) : "";
  const entry = userPresets[selectedId] || {
    id: safePresetId(controls.userPresetName.value || "current"),
    label: controls.userPresetName.value || "current preset",
    createdAt: new Date().toISOString(),
    snapshot: captureDesignSnapshot(),
  };
  const blob = new Blob([JSON.stringify({ type: "electro-user-preset", version: 1, preset: entry }, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, `${safePresetId(entry.label)}.electro-preset.json`);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  setStatus(`preset exported: ${entry.label}`);
}

async function importUserPresetFile(file) {
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) {
    throw new Error("Preset file too large (>4MB)");
  }
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error("Invalid JSON");
  }
  const entries = [];
  if (isPlainObject(parsed)) {
    if (parsed.type === "electro-user-preset" && parsed.preset) entries.push(parsed.preset);
    else if (parsed.snapshot) entries.push(parsed);
    else if (Array.isArray(parsed.presets)) entries.push(...parsed.presets);
  }
  if (!entries.length) throw new Error("Unsupported preset file");

  let lastKey = "";
  let imported = 0;
  entries.forEach((entry) => {
    const sanitized = sanitizeUserPresetEntry(entry);
    if (!sanitized) return;
    userPresets[sanitized.id] = sanitized;
    lastKey = userPresetKey(sanitized.id);
    imported += 1;
  });
  if (!imported) throw new Error("No valid presets in file");
  persistUserPresets();
  syncPresetGrid(lastKey);
  if (lastKey) applyPreset(lastKey);
  setStatus(`imported ${imported} preset${imported > 1 ? "s" : ""}`);
}

// Names hidden from the preset grid and the preset select. They remain in
// the `presets` object so old user snapshots still load, but they no longer
// appear in the UI lists.
const HIDDEN_PRESETS = new Set([
  "spiral", "sliced", "bubble", "brutal", "glyph", "vortex", "hwf",
  "captcha", "retroterminal", "label", "security", "pcbtag", "acrisp",
  "paradise", "unfamiliar",
  // From latest screenshot — keep only Aero, Work, Flat Sec.
  "liquid", "poster", "signal", "chrome", "fold", "terminal",
  "dotmatrix", "bubblegum", "newaesthetic", "datadecay", "signalid", "acidlabel",
  // Impulse 01–08, Chain 01–04, Liquid Edge 01–04 (extraWarpSeeds family).
  "impulse01", "impulse02", "impulse03", "impulse04",
  "impulse05", "impulse06", "impulse07", "impulse08",
  "warpchain01", "warpchain02", "warpchain03", "warpchain04",
  "liquidedge01", "liquidedge02", "liquidedge03", "liquidedge04",
  // Rupture, Poster Warp, Wide Bend (rest of extraWarpSeeds family).
  "rupture01", "rupture02", "rupture03", "rupture04",
  "posterwarp01", "posterwarp02", "posterwarp03", "posterwarp04",
  "widebend01", "widebend02",
  // Readable 01–20 — keep only 10 and 18.
  "readimp01", "readimp02", "readimp03", "readimp04", "readimp05",
  "readimp06", "readimp07", "readimp08", "readimp09",
  "readimp11", "readimp12", "readimp13", "readimp14", "readimp15",
  "readimp16", "readimp17", "readimp19", "readimp20",
  // Electric preset seeds — keep none of these.
  "voltagearc", "circuittrace", "oscilloword", "shortcircuit",
  "magfield", "staticcharge", "neontube", "currentflow",
  "signaloverload", "polaritymark", "electricpcb", "capacitorpop",
  // Retro format seeds — keep only Retro VHS, Teletext, Xerox.
  "retrocassette", "retrofloppy", "retroreceipt", "retroarcade",
  "retrominidisc", "retrorave", "retroticket", "retrocrt",
  // Character-warp seeds — keep only Liquid char 04 and Electric body 01.
  "quake01", "quake02", "quake03", "quake04",
  "liquidchar01", "liquidchar02", "liquidchar03",
  "electricbody02", "electricbody03", "electricbody04",
]);

function syncPresetGrid() {
  const grid = document.querySelector("#presetGrid");
  const visibleBuiltins = Object.keys(presets).filter((name) => !HIDDEN_PRESETS.has(name));
  const customNames = Object.keys(userPresets).map(userPresetKey);
  const allNames = [...visibleBuiltins, ...customNames];
  const names = visibleBuiltins;
  const count = document.querySelector("#presetCount");
  if (count) count.textContent = String(allNames.length);
  if (controls.presetSelect) {
    const selected = arguments[0] || controls.presetSelect.value;
    controls.presetSelect.innerHTML = "";
    allNames.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      if (name.startsWith("custom:")) {
        const entry = userPresets[name.slice(7)];
        option.textContent = `★ ${entry?.label || name.slice(7)}`;
      } else {
        option.textContent = presetLabels[name] || name.charAt(0).toUpperCase() + name.slice(1);
      }
      controls.presetSelect.append(option);
    });
    controls.presetSelect.value = selected && (presets[selected] || userPresets[selected.slice?.(7)]) ? selected : allNames[0] || "";
  }
  if (!grid) return;
  grid.innerHTML = "";
  allNames.forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.preset = name;
    if (name.startsWith("custom:")) {
      const entry = userPresets[name.slice(7)];
      button.textContent = `★ ${entry?.label || name.slice(7)}`;
    } else {
      button.textContent = presetLabels[name] || name.charAt(0).toUpperCase() + name.slice(1);
    }
    grid.append(button);
  });
}

function num(id) {
  return Number(controls[id].value);
}

function baseSettings() {
  return {
    text: controls.textInput.value || "type",
    blockMode: state.blockMode,
    blockText: state.blockText,
    fontFamily: controls.fontSelect.value,
    fontSize: num("fontSize"),
    fontWeight: num("fontWeight"),
    tracking: num("tracking"),
    italic: num("italic"),
    wave: num("wave"),
    frequency: num("frequency"),
    twist: num("twist"),
    shear: num("shear"),
    pinch: num("pinch"),
    jitter: num("jitter"),
    trail: num("trail"),
    depth: num("depth"),
    arc: num("arc"),
    bulge: num("bulge"),
    perspective: num("perspective"),
    slice: num("slice"),
    spin: num("spin"),
    ripple: num("ripple"),
    blockShift: num("blockShift"),
    fisheye: num("fisheye"),
    vectorPull: num("vectorPull"),
    orbitWarp: num("orbitWarp"),
    tunnelWarp: num("tunnelWarp"),
    fanWarp: num("fanWarp"),
    charMode: controls.charMode.value,
    charLetterStagger: num("charLetterStagger"),
    charWidthFlux: num("charWidthFlux"),
    charEdgePull: num("charEdgePull"),
    charCoreLock: num("charCoreLock"),
    charSignalTear: num("charSignalTear"),
    charGlyphTension: num("charGlyphTension"),
    charBaselineDrift: num("charBaselineDrift"),
    charCounterPull: num("charCounterPull"),
    charEdgeRipple: num("charEdgeRipple"),
    charStemStretch: num("charStemStretch"),
    charPhase: num("charPhase"),
    charFragment: num("charFragment"),
    charGravity: num("charGravity"),
    charContourInflate: num("charContourInflate"),
    charTerminalDrag: num("charTerminalDrag"),
    charCounterTwist: num("charCounterTwist"),
    charLetterRotate: num("charLetterRotate"),
    charStepQuantize: num("charStepQuantize"),
    charRouteBend: num("charRouteBend"),
    charImpulseAngle: num("charImpulseAngle"),
    charInkSpread: num("charInkSpread"),
    threeMode: controls.threeMode.value,
    threeDepth: num("threeDepth"),
    threeBend: num("threeBend"),
    threeSkew: num("threeSkew"),
    threeRotateX: num("threeRotateX"),
    threeRotateY: num("threeRotateY"),
    threeRotateZ: num("threeRotateZ"),
    threeZoom: num("threeZoom"),
    threePerspective: num("threePerspective"),
    threeExtrude: num("threeExtrude"),
    threeRelief: num("threeRelief"),
    threeLight: num("threeLight"),
    fillMode: controls.fillMode.value,
    fillAlpha: num("fillAlpha"),
    strokeMode: controls.strokeMode.value,
    strokeAlign: controls.strokeAlign.value,
    textureMode: controls.textureMode.value,
    filterMode: controls.filterMode.value,
    dotBodyMode: controls.dotBodyMode.value,
    patternScale: num("patternScale"),
    strokeWidth: num("strokeWidth"),
    strokeOffset: num("strokeOffset"),
    outlineLayers: num("outlineLayers"),
    outlineGap: num("outlineGap"),
    strokeBreak: num("strokeBreak"),
    inlineCut: num("inlineCut"),
    holePunch: num("holePunch"),
    pixelate: num("pixelate"),
    roughen: num("roughen"),
    dotSize: num("dotSize"),
    dotSpacing: num("dotSpacing"),
    dotDropout: num("dotDropout"),
    dotJitter: num("dotJitter"),
    edgeImpulse: num("edgeImpulse"),
    edgeClump: num("edgeClump"),
    edgeDotSize: num("edgeDotSize"),
    edgeSpread: num("edgeSpread"),
    edgeBreak: num("edgeBreak"),
    glow: num("glow"),
    textureAmount: num("textureAmount"),
    filterAmount: num("filterAmount"),
    filterBlur: num("filterBlur"),
    filterContrast: num("filterContrast"),
    filterFeedback: num("filterFeedback"),
    strokeColor: controls.strokeColor.value,
    editionText: controls.editionText?.value || "HWF.EDITION",
    microText: controls.microText.value,
    overlayDensity: num("overlayDensity"),
    lineWork: num("lineWork"),
    graphicMode: controls.graphicMode?.value || "off",
    graphicBrushMode: controls.graphicBrushMode?.value || "impulse",
    graphicDraw: controls.graphicDrawToggle?.checked || false,
    graphicDensity: num("graphicDensity"),
    graphicLineWeight: num("graphicLineWeight"),
    graphicPulse: num("graphicPulse"),
    graphicJitter: num("graphicJitter"),
    graphicLength: num("graphicLength"),
    graphicSpread: num("graphicSpread"),
    graphicStep: num("graphicStep"),
    graphicGlow: num("graphicGlow"),
    graphicDash: num("graphicDash"),
    graphicDrift: num("graphicDrift"),
    graphicNodeSize: num("graphicNodeSize"),
    graphicColor: controls.graphicColor?.value || "#f2f2ec",
    photoMode: controls.photoModeToggle?.checked || false,
    photoLoaded: Boolean(photoImage),
    photoName: state.photo?.name || "",
    photoFit: controls.photoFit?.value || "cover",
    photoBlend: controls.photoBlend?.value || "source-over",
    photoPalette: controls.photoPalette?.value || "natural",
    photoMaskShape: controls.photoMaskShape?.value || "none",
    photoKeyMode: controls.photoKeyMode?.value || "off",
    photoWarpMode: controls.photoWarpMode?.value || "wave",
    photoOpacity: num("photoOpacity"),
    photoScale: num("photoScale"),
    photoX: num("photoX"),
    photoY: num("photoY"),
    photoRotate: num("photoRotate"),
    photoSkewX: num("photoSkewX"),
    photoSkewY: num("photoSkewY"),
    photoBrightness: num("photoBrightness"),
    photoContrast: num("photoContrast"),
    photoSaturate: num("photoSaturate"),
    photoHue: num("photoHue"),
    photoThreshold: num("photoThreshold"),
    photoDither: num("photoDither"),
    photoPosterize: num("photoPosterize"),
    photoDuotone: num("photoDuotone"),
    photoSolarize: num("photoSolarize"),
    photoPixelate: num("photoPixelate"),
    photoBlur: num("photoBlur"),
    photoSharpen: num("photoSharpen"),
    photoChannelShift: num("photoChannelShift"),
    photoGlitch: num("photoGlitch"),
    photoScanlines: num("photoScanlines"),
    photoHalftone: num("photoHalftone"),
    photoGrain: num("photoGrain"),
    photoEdge: num("photoEdge"),
    photoVignette: num("photoVignette"),
    photoMaskRound: num("photoMaskRound"),
    photoMaskFeather: num("photoMaskFeather"),
    photoKeyCut: num("photoKeyCut"),
    photoWarp: num("photoWarp"),
    photoInvert: num("photoInvert"),
    effectStackMode: controls.effectStackMode?.value || "classic",
    effectPost: controls.effectPostToggle?.checked !== false,
    layerBackgroundVisible: controls.layerBackgroundToggle?.checked !== false,
    layerBackgroundOpacity: num("layerBackgroundOpacity"),
    layerPhotoVisible: controls.layerPhotoToggle?.checked !== false,
    layerPhotoOpacity: num("layerPhotoOpacity"),
    layerTextVisible: controls.layerTextToggle?.checked !== false,
    layerTextOpacity: num("layerTextOpacity"),
    layerGraphicsVisible: controls.layerGraphicsToggle?.checked !== false,
    layerGraphicsOpacity: num("layerGraphicsOpacity"),
    layerImpulseVisible: controls.layerImpulseToggle?.checked !== false,
    layerImpulseOpacity: num("layerImpulseOpacity"),
    layerElectricVisible: controls.layerElectricToggle?.checked !== false,
    layerElectricOpacity: num("layerElectricOpacity"),
    layerAudioVisible: controls.layerAudioToggle?.checked !== false,
    layerAudioOpacity: num("layerAudioOpacity"),
    techBoxes: controls.techBoxesToggle.checked,
    codeLines: controls.codeLinesToggle.checked,
    browserStrip: controls.browserStripToggle.checked,
    badges: controls.badgesToggle.checked,
    registrationMarks: controls.registrationToggle.checked,
    layoutMode: controls.layoutMode.value,
    layoutSplit: num("layoutSplit"),
    layoutTilt: num("layoutTilt"),
    layoutInset: num("layoutInset"),
    plasticShine: num("plasticShine"),
    electricMode: controls.electricMode.value,
    electricVoltage: num("electricVoltage"),
    electricCurrent: num("electricCurrent"),
    electricFrequency: num("electricFrequency"),
    electricStatic: num("electricStatic"),
    electricArcs: num("electricArcs"),
    electricTraces: num("electricTraces"),
    electricNeon: num("electricNeon"),
    electricOverload: num("electricOverload"),
    impulseMode: controls.impulseMode.value,
    impulseField: num("impulseField"),
    impulseBend: num("impulseBend"),
    impulseBit: num("impulseBit"),
    impulseSparks: num("impulseSparks"),
    impulseJump: num("impulseJump"),
    impulseDebris: num("impulseDebris"),
    impulseTopo: num("impulseTopo"),
    impulseBoot: num("impulseBoot"),
    impulseReadability: num("impulseReadability"),
    impulseRays: num("impulseRays"),
    impulseRings: num("impulseRings"),
    impulseTicks: num("impulseTicks"),
    fillColor: controls.fillColor.value,
    shadowColor: controls.shadowColor.value,
    meshColor: controls.meshColor.value,
    backgroundColor: controls.backgroundColor.value,
    textVisible: controls.textVisibleToggle?.checked ?? true,
    stageGrid: controls.stageGridToggle?.checked ?? true,
    stageShards: controls.stageShardsToggle?.checked ?? true,
    lettersOnly: controls.lettersOnlyToggle.checked,
    transparent: controls.transparentToggle.checked,
    highRes: controls.highResToggle.checked,
    showMesh: state.toggles.mesh,
    showLetters: state.toggles.letters,
    showMeshEdit: state.toggles.meshEdit,
    showThreeEdit: state.toggles.threeEdit,
    showBrush: state.toggles.brush,
    showPins: state.toggles.pins,
    showGlyphPoints: state.toggles.glyphPoints,
    showGhost: state.toggles.ghost,
    showTrail: state.toggles.trail,
    handles: state.handles.map((point) => ({ ...point })),
    motionLoop: controls.motionLoop.checked,
    motionSmooth: controls.motionSmoothToggle.checked,
    motionQuality: controls.motionQuality.value,
    motionAutoQuality: controls.motionAutoQualityToggle?.checked || false,
    motionFps: num("motionFps"),
    motionDuration: num("motionDuration"),
    motionSpeed: num("motionSpeed"),
    motionAmount: num("motionAmount"),
    motionWave: num("motionWave"),
    motionTwist: num("motionTwist"),
    motionDrift: num("motionDrift"),
    motionEcho: num("motionEcho"),
    motionBlur: num("motionBlur"),
    motionPosterize: num("motionPosterize"),
    motionStrobe: num("motionStrobe"),
    motionScan: num("motionScan"),
    motionNoise: num("motionNoise"),
    motionZoom: num("motionZoom"),
    motionRotate: num("motionRotate"),
    motionPhaseShift: num("motionPhaseShift"),
    motionCells: num("motionCells"),
    cameraReactive: controls.cameraReactiveToggle?.checked || false,
    cameraPreview: controls.cameraPreviewToggle?.checked || false,
    cameraStage: controls.cameraStageToggle?.checked || false,
    cameraReactionMode: controls.cameraReactionMode?.value || "pulse",
    cameraVideoStyle: controls.cameraVideoStyle?.value || "mono",
    cameraHandMode: controls.cameraHandMode?.value || "breakup",
    cameraVideoPlacement: controls.cameraVideoPlacement?.value || "center",
    cameraSensitivity: Number(controls.cameraSensitivity?.value ?? 115),
    cameraAmount: Number(controls.cameraAmount?.value ?? 95),
    cameraDecay: Number(controls.cameraDecay?.value ?? 42),
    cameraSparks: Number(controls.cameraSparks?.value ?? 72),
    cameraVideoOpacity: Number(controls.cameraVideoOpacity?.value ?? 72),
    cameraVideoThreshold: Number(controls.cameraVideoThreshold?.value ?? 44),
    cameraVideoEdge: Number(controls.cameraVideoEdge?.value ?? 72),
    cameraTrail: Number(controls.cameraTrail?.value ?? 34),
    cameraHandBreak: Number(controls.cameraHandBreak?.value ?? 112),
    cameraHandStretch: Number(controls.cameraHandStretch?.value ?? 92),
    cameraPixelTear: Number(controls.cameraPixelTear?.value ?? 86),
    motionPreset: state.motion.preset,
    audioVisualMode: controls.audioVisualMode?.value || "off",
    audioModeAmount: Number(controls.audioModeAmount?.value ?? 0),
    audioTriggerSharpness: Number(controls.audioTriggerSharpness?.value ?? 100),
    audioMeterOverlay: controls.audioMeterOverlayToggle?.checked || false,
    audioMeterOverlaySize: Number(controls.audioMeterOverlaySize?.value ?? 92),
    audioRoleMode: controls.audioRoleMode?.value || "classic",
    audioReadableChaos: controls.audioReadableChaosToggle?.checked || false,
    audioReadableLock: Number(controls.audioReadableLock?.value ?? 92),
    audioBrush: controls.audioBrushToggle?.checked || false,
    audioBrushAmount: Number(controls.audioBrushAmount?.value ?? 115),
    audioBrushMode: controls.audioBrushMode?.value || "impulse",
    audioDropScene: controls.audioDropSceneToggle?.checked || false,
    audioDropSceneMode: controls.audioDropSceneMode?.value || "overload",
    audioOutline: controls.audioOutlineToggle?.checked || false,
    audioOutlineAmount: Number(controls.audioOutlineAmount?.value ?? 120),
    readableBlast: controls.readableBlastToggle?.checked || false,
    readableBlastMode: controls.readableBlastMode?.value || "storm",
    readableTextLock: Number(controls.readableTextLock?.value ?? 0),
    readableBlastAmount: Number(controls.readableBlastAmount?.value ?? 0),
    readableBlastAudio: Number(controls.readableBlastAudio?.value ?? 0),
    readableBlastDensity: Number(controls.readableBlastDensity?.value ?? 0),
    keyframeEnabled: controls.keyframeToggle.checked,
    keyframeEase: controls.keyframeEase.value,
    keyframeTransitionMode: controls.keyframeTransitionMode?.value || "blend",
    keyframeCycleMode: controls.keyframeCycleMode?.value || "pingpong",
    keyframeBlend: num("keyframeBlend") / 100,
    keyframeStagger: Number(controls.keyframeStagger?.value ?? 0),
    keyframeImpact: Number(controls.keyframeImpact?.value ?? 0),
    keyframeHold: Number(controls.keyframeHold?.value ?? 0),
  };
}

// Fields that must keep full float precision even during motion playback —
// changing them coarsely would either break timing or shift colors/modes.
const QUANTIZE_SKIP = new Set([
  "text",
  "microText",
  "fontFamily",
  "fillMode",
  "strokeMode",
  "strokeAlign",
  "textureMode",
  "filterMode",
  "dotBodyMode",
  "threeMode",
  "layoutMode",
  "electricMode",
  "impulseMode",
  "graphicMode",
  "graphicBrushMode",
  "audioVisualMode",
  "audioOverlayMode",
  "audioSection",
  "fillColor",
  "meshColor",
  "shadowColor",
  "backgroundColor",
  "strokeColor",
  "graphicColor",
  "motionPreset",
  "keyframeEase",
  "keyframeTransitionMode",
  "keyframeCycleMode",
  "motionTime",
  "transitionMode",
  "transitionT",
  "transitionPulse",
  "motionPhase",
  "motionPulse",
  "motionOpacity",
  "motionScale",
  "motionCellJitter",
  "motionScanOffset",
  "motionMelt",
  "motionOrbitX",
  "motionOrbitY",
  "motionJitter",
  "fontSize",
  "fontWeight",
  "frequency",
  "electricFrequency",
  "audioShock",
  "audioBeatPhase",
  "audioGridPhase",
  "audioRiverPower",
  "audioDropBurst",
  "audioStereoWidth",
  "audioScanPhase",
  "audioNoiseBloom",
  "audioQuietCharge",
  "audioTunnelPower",
  "audioDropScenePower",
  "audioOutlinePulse",
  "audioCellAmountLive",
  "audioContourAmountLive",
]);

function quantizeMotionSettings(settings) {
  for (const key in settings) {
    if (QUANTIZE_SKIP.has(key)) continue;
    const value = settings[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      settings[key] = Math.round(value);
    }
  }
}

function scaledAudioBands(bands, intensity) {
  return {
    bass: (bands.bass || 0) * intensity,
    mid: (bands.mid || 0) * intensity,
    treble: (bands.treble || 0) * intensity,
    level: (bands.level || 0) * intensity,
    onset: (bands.onset || 0) * intensity,
    kick: (bands.kick || 0) * intensity,
    snare: (bands.snare || 0) * intensity,
    hat: (bands.hat || 0) * intensity,
    kickHit: (bands.kickHit || 0) * intensity,
    snareHit: (bands.snareHit || 0) * intensity,
    hatHit: (bands.hatHit || 0) * intensity,
    onsetHit: (bands.onsetHit || 0) * intensity,
    centroid: bands.centroid || 0,
    rms: (bands.rms || 0) * intensity,
    stereo: bands.stereo || 0,
    drop: (bands.drop || 0) * intensity,
    bpm: bands.bpm || 0,
    bpmConfidence: bands.bpmConfidence || 0,
    analysis: bands.analysis || null,
    multi: (bands.multi || []).map((value) => value * intensity),
  };
}

function applyAudioBpmLock(settings, bands) {
  if (!controls.audioBpmLockToggle?.checked) return;
  const bpm = Number(bands.bpm || bands.analysis?.bpm || 0);
  if (!Number.isFinite(bpm) || bpm <= 0) return;
  const beats = Number(controls.audioBeatDivision?.value || 4);
  const duration = (60 / bpm) * Math.max(1, beats);
  settings.motionDuration = Math.min(16, Math.max(0.18, duration));
}

function assignAudioDeformState(settings, bands, mappingKey, intensity) {
  const strongModes = new Set([
    "beatdeform",
    "basscrush",
    "snarecut",
    "hatcorona",
    "dropfracture",
    "spectrumcells",
    "polyrhythm",
    "pulsegrid",
    "stereowarp",
    "subtunnel",
    "scannerprint",
    "dustbloom",
    "drumglyph",
  ]);
  const strong = strongModes.has(mappingKey) ? 1.45 : 0.68;
  const beatDepth = (Number(controls.audioBeatDepth?.value || 100) / 100) * strong;
  const cellAmount = (Number(controls.audioCellAmount?.value || 100) / 100) * beatDepth;
  const contourAmount = (Number(controls.audioContourAmount?.value || 100) / 100) * beatDepth;
  const bpm = Number(bands.bpm || bands.analysis?.bpm || 0);
  const beatSeconds = bpm > 0 ? 60 / bpm : Math.max(0.2, settings.motionDuration || 1);
  const trackTime = audioEngine.state.currentTime || settings.motionTime || 0;
  const beatPhase = ((trackTime / beatSeconds) % 1 + 1) % 1;
  const shock = Math.min(2.2, Math.max(bands.kick || 0, bands.onset || 0, (bands.drop || 0) * 1.25) * beatDepth);
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [bands.bass, bands.bass, bands.mid, bands.mid, bands.mid, bands.treble, bands.treble, bands.treble];

  settings.audioBeatPhase = beatPhase;
  settings.audioShock = shock;
  settings.audioCellAmountLive = cellAmount;
  settings.audioContourAmountLive = contourAmount;
  settings.audioMulti = multi;
  settings.audioKick = bands.kick || 0;
  settings.audioSnare = bands.snare || 0;
  settings.audioHat = bands.hat || 0;
  settings.audioDrop = bands.drop || 0;
  settings.audioLetterDeltas = audioLetterDeltas(bands, textLetters().length, {
    intensity: beatDepth,
    mode: mappingKey,
  });
  settings.edgeImpulse += (bands.mid * 54 + bands.hat * 72 + shock * 58) * contourAmount;
  settings.edgeBreak += (bands.snare * 45 + bands.hat * 38) * contourAmount;
  settings.edgeClump += shock * 34 * contourAmount;
  settings.strokeOffset += shock * 9 * contourAmount;
  settings.dotJitter += bands.hat * 8 * contourAmount;
  settings.impulseSparks += bands.hat * 54 * contourAmount;
  settings.impulseDebris += bands.snare * 48 * contourAmount;

  const q = (value, scale = 12) => Math.round(Math.max(0, value || 0) * scale);
  settings.audioGlyphKey = [
    mappingKey,
    q(bands.kick),
    q(bands.snare),
    q(bands.hat),
    q(bands.bass, 8),
    q(bands.mid, 8),
    q(bands.treble, 8),
    q(bands.drop, 16),
    Math.round(beatDepth * 20),
    Math.round(cellAmount * 20),
    Math.round(contourAmount * 20),
    textLetters().length,
  ].join(":");
}

function audioSectionFromBands(bands) {
  if (!audioEngine.state.hasTrack) return "idle";
  const duration = audioEngine.state.duration || 0;
  const progress = duration > 0 ? clamp01((audioEngine.state.currentTime || 0) / duration) : 0;
  const energy = Math.max(bands.level || 0, bands.rms || 0, (bands.bass || 0) * 0.75, (bands.mid || 0) * 0.65);
  if ((bands.drop || 0) > 0.18) return "drop";
  if (progress < 0.12 && energy < 0.42) return "intro";
  if (progress > 0.88 && energy < 0.5) return "outro";
  if (energy < 0.13 && (bands.onset || 0) < 0.12) return "break";
  if (energy > 0.58 || Math.max(bands.kick || 0, bands.snare || 0) > 0.48) return "peak";
  return "groove";
}

function setAudioMax(settings, key, value, limit = 220) {
  settings[key] = Math.min(limit, Math.max(Number(settings[key]) || 0, value));
}

function setAudioMode(settings, key, value) {
  if (!settings[key] || settings[key] === "off" || settings[key] === "none" || settings[key] === "solid") {
    settings[key] = value;
  }
}

function applyAudioReactorMode(settings, base, bands) {
  const mode = settings.audioVisualMode || "off";
  const overlayOnly = Boolean(settings.audioMeterOverlay);
  if (mode === "off" && !overlayOnly) return;

  const amount = Math.max(0, Number(settings.audioModeAmount || 0) / 100);
  const sharpness = Math.max(0, Number(settings.audioTriggerSharpness || 100) / 100);
  const kick = clamp01(((bands.kickHit || 0) * 1.35 + (bands.kick || 0) * 0.72) * (0.72 + sharpness * 0.4));
  const snare = clamp01(((bands.snareHit || 0) * 1.3 + (bands.snare || 0) * 0.78) * (0.72 + sharpness * 0.36));
  const hat = clamp01(((bands.hatHit || 0) * 1.25 + (bands.hat || 0) * 0.82 + (bands.treble || 0) * 0.2) * (0.72 + sharpness * 0.3));
  const bass = clamp01(bands.bass || 0);
  const mid = clamp01(bands.mid || 0);
  const treble = clamp01(bands.treble || 0);
  const drop = clamp01(bands.drop || 0);
  const hit = clamp01(Math.max(kick, snare * 0.92, (bands.onset || 0) * 0.8, drop * 1.1));
  const multi = bands.multi?.length ? bands.multi : [bass, bass, mid, mid, mid, treble, treble, treble];

  settings.audioReactorActive = mode !== "off";
  settings.audioBands = {
    bass, mid, treble, kick, snare, hat, hit, drop,
    onset: clamp01(bands.onset || 0),
    centroid: clamp01(bands.centroid || 0),
    level: clamp01(bands.level || 0),
    rms: clamp01(bands.rms || 0),
    stereo: clamp01(bands.stereo || 0),
    bpm: bands.bpm || 0,
    multi: multi.slice(0, 8),
  };
  settings.audioGraphicPower = amount * (0.4 + Math.max(hit, bass * 0.55, mid * 0.45, treble * 0.5));
  settings.audioOverlayMode = mode === "off" ? "" : mode;
  if (mode !== "off") settings.lettersOnly = false;

  if (mode === "routing") {
    settings.depth += bass * 80 * amount;
    settings.bulge += bass * 64 * amount;
    settings.wave += (mid - 0.18) * 72 * amount;
    settings.twist += mid * 54 * amount - bass * 18 * amount;
    settings.edgeImpulse += (mid * 78 + treble * 42) * amount;
    settings.impulseField += (bass * 78 + mid * 48) * amount;
    setAudioMode(settings, "graphicMode", "retro-bands");
    setAudioMode(settings, "electricMode", "busgrid");
    setAudioMax(settings, "graphicDensity", 28 + (mid + treble) * 58 * amount, 160);
    setAudioMax(settings, "graphicLineWeight", 1.2 + bass * 4 * amount, 18);
    setAudioMax(settings, "electricTraces", 42 + (bass + mid) * 54 * amount, 170);
    setAudioMax(settings, "impulseTicks", 34 + treble * 70 * amount, 170);
  } else if (mode === "impact") {
    const snap = hit * amount * (0.8 + sharpness * 0.7);
    settings.motionScale = (settings.motionScale || 1) + snap * 0.18;
    settings.depth += snap * 125;
    settings.pinch -= snap * 75;
    settings.blockShift += snare * 95 * amount;
    settings.slice += snare * 112 * amount;
    settings.edgeClump += kick * 58 * amount;
    settings.edgeBreak += (snare + hat) * 55 * amount;
    settings.strokeOffset += kick * 12 * amount;
    setAudioMode(settings, "graphicMode", "retro-bursts");
    setAudioMode(settings, "electricMode", "short");
    settings.impulseMode = settings.impulseMode === "off" ? "spark" : settings.impulseMode;
    setAudioMax(settings, "impulseJump", 64 + snap * 88, 180);
    setAudioMax(settings, "impulseSparks", 54 + hat * 95 * amount, 180);
    setAudioMax(settings, "electricVoltage", 66 + snap * 90, 190);
    setAudioMax(settings, "graphicDensity", 36 + snap * 72, 170);
  } else if (mode === "readable") {
    settings.readableBlast = true;
    settings.readableBlastMode = "storm";
    settings.readableTextLock = Math.max(settings.readableTextLock || 0, 90);
    settings.readableBlastAmount = Math.max(settings.readableBlastAmount || 0, 135 + amount * 46);
    settings.readableBlastAudio = Math.max(settings.readableBlastAudio || 0, 160 + sharpness * 35);
    settings.readableBlastDensity = Math.max(settings.readableBlastDensity || 0, 118 + amount * 38);
    setAudioMode(settings, "graphicMode", "retro-all");
    setAudioMax(settings, "graphicDensity", 42 + Math.max(mid, treble) * 74 * amount, 170);
  } else if (mode === "perletter") {
    const letterAmount = Math.max(0.45, amount * 1.25);
    settings.audioLetterDeltas = audioLetterDeltas(bands, textLetters().length, {
      intensity: letterAmount,
      mode: "spectrumcells",
    });
    settings.charMode = settings.charMode === "off" ? "signalstairs" : settings.charMode;
    settings.charLetterStagger += 34 * amount;
    settings.charWidthFlux += bass * 74 * amount;
    settings.charBaselineDrift += (mid - 0.22) * 80 * amount;
    settings.charStepQuantize += treble * 92 * amount;
    settings.audioCellAmountLive = Math.max(settings.audioCellAmountLive || 0, amount * 1.2);
    setAudioMode(settings, "graphicMode", "retro-terminal");
    setAudioMax(settings, "graphicDensity", 26 + treble * 60 * amount, 140);
  } else if (mode === "contourscope") {
    settings.strokeMode = settings.strokeMode === "solid" ? "beads" : settings.strokeMode;
    settings.strokeAlign = "outside";
    settings.impulseMode = settings.impulseMode === "off" ? "contour" : settings.impulseMode;
    settings.edgeImpulse += (mid * 92 + hit * 62) * amount;
    settings.edgeClump += (bass * 44 + kick * 52) * amount;
    settings.edgeBreak += (treble * 64 + snare * 40) * amount;
    settings.strokeWidth += Math.max(1, bass * 7 * amount);
    settings.outlineLayers = Math.max(settings.outlineLayers || 1, hit > 0.24 ? 2 : 1);
    setAudioMax(settings, "impulseTopo", 46 + mid * 82 * amount, 170);
    setAudioMax(settings, "impulseTicks", 42 + treble * 72 * amount, 170);
    setAudioMode(settings, "graphicMode", "retro-signal");
    setAudioMax(settings, "graphicDensity", 20 + (mid + treble) * 42 * amount, 140);
  } else if (mode === "transients") {
    settings.impulseMode = "spark";
    settings.electricMode = "short";
    setAudioMode(settings, "graphicMode", "retro-bursts");
    settings.slice += snare * 96 * amount;
    settings.blockShift += snare * 88 * amount;
    settings.dotJitter += hat * 12 * amount;
    settings.edgeImpulse += (kick * 68 + hat * 84) * amount;
    setAudioMax(settings, "impulseSparks", 56 + hat * 105 * amount + hit * 44, 190);
    setAudioMax(settings, "impulseDebris", 36 + snare * 90 * amount, 180);
    setAudioMax(settings, "impulseRays", 28 + kick * 86 * amount, 170);
    setAudioMax(settings, "electricArcs", 4 + hit * 9 * amount, 18);
    setAudioMax(settings, "electricStatic", 38 + hat * 96 * amount, 180);
    setAudioMax(settings, "graphicDensity", 30 + Math.max(kick, snare, hat) * 82 * amount, 170);
  } else if (mode === "sections") {
    const section = audioSectionFromBands(bands);
    settings.audioSection = section;
    lastAudioSection = section;
    if (section === "intro") {
      setAudioMode(settings, "graphicMode", "retro-dust");
      settings.impulseMode = settings.impulseMode === "off" ? "mono" : settings.impulseMode;
      setAudioMax(settings, "graphicDensity", 18 + treble * 35 * amount, 90);
      setAudioMax(settings, "impulseBit", 32 + treble * 46 * amount, 120);
    } else if (section === "break" || section === "outro") {
      settings.readableBlast = true;
      settings.readableBlastMode = "scanner";
      settings.readableTextLock = Math.max(settings.readableTextLock || 0, 92);
      setAudioMode(settings, "graphicMode", "retro-terminal");
      setAudioMax(settings, "overlayDensity", 22 + treble * 44 * amount, 110);
      setAudioMax(settings, "lineWork", 24 + mid * 50 * amount, 120);
    } else if (section === "drop" || section === "peak") {
      settings.readableBlast = true;
      settings.readableBlastMode = "storm";
      settings.impulseMode = "full";
      settings.electricMode = "full";
      setAudioMax(settings, "impulseField", 74 + Math.max(drop, hit) * 82 * amount, 190);
      setAudioMax(settings, "impulseRays", 48 + Math.max(drop, kick) * 72 * amount, 180);
      setAudioMax(settings, "electricOverload", 52 + Math.max(drop, hit) * 70 * amount, 180);
      setAudioMax(settings, "graphicDensity", 52 + Math.max(mid, treble, hit) * 72 * amount, 180);
    } else {
      setAudioMode(settings, "graphicMode", "retro-bands");
      setAudioMode(settings, "electricMode", "scope");
      setAudioMax(settings, "graphicDensity", 28 + (mid + treble) * 48 * amount, 130);
      setAudioMax(settings, "electricCurrent", 34 + bass * 54 * amount, 140);
      setAudioMax(settings, "impulseTicks", 34 + treble * 52 * amount, 140);
    }
  } else if (mode === "smoothtrigger") {
    const smooth = clamp01((bass * 0.54 + mid * 0.36 + treble * 0.22) * amount);
    const trig = clamp01(Math.max(kick, snare, hat, drop) * amount * (0.5 + sharpness * 0.8));
    const mix = clamp01(sharpness / 1.4);
    settings.motionScale = (settings.motionScale || 1) + lerpValue(smooth * 0.07, trig * 0.2, mix);
    settings.wave += lerpValue(smooth * 56, trig * 18, mix);
    settings.twist += lerpValue(smooth * 44, trig * 62, mix);
    settings.jitter += lerpValue(smooth * 8, trig * 36, mix);
    settings.motionBlur += (1 - mix) * 5;
    settings.motionStrobe += mix * trig * 54;
    settings.motionPosterize += mix > 0.8 ? Math.round(trig * 8) : 0;
    setAudioMode(settings, "graphicMode", mix > 0.62 ? "retro-signal" : "retro-bands");
    setAudioMax(settings, "graphicDensity", 24 + Math.max(smooth, trig) * 62, 140);
  } else if (mode === "typopresets") {
    const dominant = drop > 0.18 ? "drop" : bass > mid && bass > treble ? "bass" : treble > mid ? "high" : snare > kick ? "cut" : "flow";
    if (dominant === "bass") {
      settings.charMode = "edgepull";
      settings.threeMode = settings.threeMode === "none" ? "magnet" : settings.threeMode;
      settings.strokeMode = "tube";
      settings.fillMode = settings.fillMode === "transparent" ? "solid" : settings.fillMode;
      settings.depth += bass * 96 * amount;
      settings.bulge += bass * 86 * amount;
      setAudioMax(settings, "edgeClump", 42 + bass * 52 * amount, 150);
    } else if (dominant === "high") {
      settings.charMode = "electricbody";
      settings.strokeMode = "beads";
      settings.textureMode = settings.textureMode === "none" ? "dotfield" : settings.textureMode;
      settings.electricMode = settings.electricMode === "off" ? "static" : settings.electricMode;
      setAudioMax(settings, "edgeImpulse", 54 + treble * 74 * amount, 180);
      setAudioMax(settings, "electricStatic", 52 + treble * 80 * amount, 180);
    } else if (dominant === "cut") {
      settings.charMode = "typequake";
      settings.threeMode = settings.threeMode === "none" ? "slabs" : settings.threeMode;
      settings.strokeMode = "broken";
      settings.slice += snare * 116 * amount;
      settings.blockShift += snare * 96 * amount;
      setAudioMax(settings, "strokeBreak", 48 + snare * 70 * amount, 160);
    } else if (dominant === "drop") {
      settings.charMode = "liquidsides";
      settings.threeMode = settings.threeMode === "none" ? "vortex" : settings.threeMode;
      settings.impulseMode = "full";
      settings.electricMode = "overload";
      settings.vectorPull += drop * 120 * amount;
      settings.tunnelWarp += drop * 92 * amount;
      setAudioMax(settings, "impulseRings", 62 + drop * 80 * amount, 190);
    } else {
      settings.charMode = settings.charMode === "off" ? "signalstairs" : settings.charMode;
      settings.threeMode = settings.threeMode === "none" ? "signal" : settings.threeMode;
      settings.strokeMode = settings.strokeMode === "solid" ? "boxed" : settings.strokeMode;
      settings.wave += mid * 64 * amount;
      settings.charRouteBend += mid * 72 * amount;
      setAudioMax(settings, "lineWork", 34 + mid * 62 * amount, 150);
    }
    setAudioMode(settings, "graphicMode", "retro-terminal");
    setAudioMax(settings, "graphicDensity", 28 + Math.max(bass, mid, treble, hit) * 62 * amount, 160);
  } else if (mode === "beatgrid") {
    const beat = clamp01((kick * 1.2 + snare * 0.85 + hat * 0.45 + drop * 1.4) * amount);
    const phaseSnap = Math.round((settings.audioBeatPhase || 0) * 8) / 8;
    settings.charMode = settings.charMode === "off" ? "signalstairs" : settings.charMode;
    settings.threeMode = settings.threeMode === "none" ? "signal" : settings.threeMode;
    settings.graphicMode = beat > 0.45 ? "retro-all" : "retro-bands";
    settings.graphicBrushMode = "node";
    settings.electricMode = "busgrid";
    settings.impulseMode = settings.impulseMode === "off" ? "contour" : settings.impulseMode;
    settings.audioOverlayMode = "beatgrid";
    settings.charStepQuantize += (hat * 88 + beat * 36) * amount;
    settings.charRouteBend += (mid * 66 + beat * 42) * amount;
    settings.blockShift += snare * 75 * amount;
    settings.motionCellJitter = Math.max(settings.motionCellJitter || 0, beat * 28);
    settings.audioGridPhase = phaseSnap;
    setAudioMax(settings, "graphicDensity", 46 + beat * 82 + treble * 34, 190);
    setAudioMax(settings, "graphicStep", Math.max(4, 32 - beat * 18), 80);
    setAudioMax(settings, "graphicDash", 22 + hat * 84, 140);
    setAudioMax(settings, "lineWork", 38 + mid * 86 + beat * 44, 170);
    setAudioMax(settings, "overlayDensity", 34 + beat * 72, 170);
    setAudioMax(settings, "electricTraces", 52 + beat * 86, 190);
    setAudioMax(settings, "impulseTicks", 52 + hat * 95 + beat * 42, 190);
  } else if (mode === "spectrumriver") {
    const multiPeak = Math.max(...multi.map((value) => Number(value) || 0), bass, mid, treble);
    settings.graphicMode = multiPeak > 0.55 ? "retro-signal" : "retro-terminal";
    settings.graphicBrushMode = "trace";
    settings.electricMode = "scope";
    settings.impulseMode = settings.impulseMode === "off" ? "field" : settings.impulseMode;
    settings.audioOverlayMode = "spectrumriver";
    settings.audioRiverPower = multiPeak;
    settings.wave += (mid - 0.18) * 72 * amount;
    settings.ripple += treble * 80 * amount;
    settings.charRouteBend += mid * 96 * amount;
    settings.charBaselineDrift += (bass - treble) * 42 * amount;
    settings.graphicLength += 70 * multiPeak * amount;
    settings.graphicSpread += 110 * Math.max(treble, mid) * amount;
    settings.graphicDrift += 48 * Math.max(bass, treble) * amount;
    setAudioMax(settings, "graphicDensity", 34 + multiPeak * 92, 180);
    setAudioMax(settings, "electricCurrent", 36 + bass * 68 + mid * 42, 170);
    setAudioMax(settings, "impulseTopo", 36 + mid * 82, 170);
  } else if (mode === "dropburst") {
    const burst = clamp01(Math.max(drop * 1.4, kick * 0.88, hit * 0.75) * amount);
    settings.graphicMode = burst > 0.38 ? "retro-comet" : "retro-bursts";
    settings.graphicBrushMode = "star";
    settings.electricMode = burst > 0.32 ? "overload" : "short";
    settings.impulseMode = burst > 0.28 ? "full" : "spark";
    settings.audioOverlayMode = "dropburst";
    settings.audioDropBurst = burst;
    settings.vectorPull += burst * 145;
    settings.tunnelWarp += burst * 125;
    settings.fanWarp += burst * 105;
    settings.depth += burst * 120;
    settings.motionScale = (settings.motionScale || 1) + burst * 0.22;
    setAudioMax(settings, "graphicDensity", 38 + burst * 110, 200);
    setAudioMax(settings, "graphicGlow", burst * 90, 150);
    setAudioMax(settings, "impulseDebris", 58 + burst * 108, 210);
    setAudioMax(settings, "impulseRays", 64 + burst * 104, 210);
    setAudioMax(settings, "impulseRings", 42 + burst * 92, 190);
    setAudioMax(settings, "electricOverload", 54 + burst * 92, 200);
  } else if (mode === "callresponse") {
    const body = clamp01((bass * 0.9 + kick * 0.7) * amount);
    const cut = clamp01((snare * 0.95 + mid * 0.28) * amount);
    const fizz = clamp01((hat * 0.95 + treble * 0.58) * amount);
    settings.audioOverlayMode = "callresponse";
    settings.charMode = body > cut && body > fizz ? "edgepull" : cut > fizz ? "typequake" : "electricbody";
    settings.strokeMode = cut > 0.32 ? "broken" : fizz > 0.34 ? "beads" : "tube";
    settings.textureMode = fizz > 0.34 ? "dotfield" : settings.textureMode;
    settings.graphicMode = body > cut ? "retro-bands" : fizz > 0.34 ? "retro-snow" : "retro-terminal";
    settings.graphicBrushMode = body > cut ? "trace" : fizz > 0.34 ? "packet" : "node";
    settings.electricMode = fizz > 0.3 ? "static" : body > 0.35 ? "current" : "scope";
    settings.depth += body * 95;
    settings.bulge += body * 76;
    settings.slice += cut * 112;
    settings.strokeBreak += cut * 70;
    settings.edgeImpulse += fizz * 98 + body * 35;
    setAudioMax(settings, "graphicDensity", 32 + Math.max(body, cut, fizz) * 94, 190);
    setAudioMax(settings, "impulseSparks", 38 + fizz * 102, 190);
    setAudioMax(settings, "electricStatic", 34 + fizz * 106, 190);
  } else if (mode === "stereofield") {
    const width = clamp01(bands.stereo || 0);
    const bright = clamp01(Math.max(bands.centroid || 0, treble * 0.75));
    settings.audioOverlayMode = "stereofield";
    settings.threeMode = settings.threeMode === "none" ? "ribbon" : settings.threeMode;
    settings.graphicMode = width > 0.32 ? "retro-comet" : "retro-dust";
    settings.graphicBrushMode = "node";
    settings.electricMode = bright > 0.35 ? "corona" : "magnetic";
    settings.audioStereoWidth = width;
    settings.perspective += (width - 0.22) * 92 * amount;
    settings.orbitWarp += width * 105 * amount;
    settings.fanWarp += width * 70 * amount;
    settings.threeRotateY += (width - 0.35) * 24 * amount;
    settings.graphicSpread += width * 155 * amount;
    settings.graphicDrift += bright * 70 * amount;
    setAudioMax(settings, "graphicDensity", 24 + (width + bright) * 58, 160);
    setAudioMax(settings, "electricNeon", 30 + bright * 78, 170);
    setAudioMax(settings, "impulseRings", 26 + width * 78, 160);
  } else if (mode === "subtunnel") {
    const sub = clamp01(Math.max(bass, kick * 0.9, drop * 0.72, bands.rms || 0) * amount);
    settings.audioOverlayMode = "subtunnel";
    settings.audioTunnelPower = sub;
    settings.charMode = settings.charMode === "off" ? "liquidsides" : settings.charMode;
    settings.threeMode = settings.threeMode === "none" ? "tunnel" : settings.threeMode;
    settings.graphicMode = sub > 0.36 ? "retro-comet" : "retro-bands";
    settings.graphicBrushMode = "trace";
    settings.electricMode = "current";
    settings.impulseMode = "field";
    settings.depth += sub * 140;
    settings.tunnelWarp += sub * 145;
    settings.fisheye += sub * 82;
    settings.perspective += sub * 70;
    settings.charContourInflate += sub * 78;
    settings.charCounterPull -= sub * 52;
    setAudioMax(settings, "graphicDensity", 26 + sub * 84, 160);
    setAudioMax(settings, "graphicLength", 64 + sub * 118, 210);
    setAudioMax(settings, "impulseRings", 42 + sub * 120, 210);
    setAudioMax(settings, "electricCurrent", 44 + sub * 96, 190);
  } else if (mode === "scanprint") {
    const scan = clamp01((mid * 0.78 + snare * 0.55 + hat * 0.35) * amount);
    settings.audioOverlayMode = "scanprint";
    settings.audioScanPhase = ((settings.audioBeatPhase || 0) + scan * 0.25) % 1;
    settings.charMode = "signalstairs";
    settings.threeMode = settings.threeMode === "none" ? "slabs" : settings.threeMode;
    settings.graphicMode = scan > 0.45 ? "retro-signal" : "retro-terminal";
    settings.graphicBrushMode = "packet";
    settings.electricMode = "scope";
    settings.impulseMode = "contour";
    settings.strokeMode = settings.strokeMode === "solid" ? "broken" : settings.strokeMode;
    settings.charSignalTear += scan * 118;
    settings.charTerminalDrag += scan * 120;
    settings.charStepQuantize += hat * 112 * amount;
    settings.blockShift += snare * 78 * amount;
    settings.filterFeedback += mid * 44 * amount;
    setAudioMax(settings, "lineWork", 34 + scan * 92, 170);
    setAudioMax(settings, "overlayDensity", 30 + hat * 98 * amount, 180);
    setAudioMax(settings, "graphicDensity", 28 + scan * 80, 170);
    setAudioMax(settings, "impulseTopo", 42 + scan * 92, 180);
  } else if (mode === "phasecut") {
    const cut = clamp01((snare * 1.1 + mid * 0.32 + drop * 0.45) * amount);
    settings.audioOverlayMode = "phasecut";
    settings.charMode = "typequake";
    settings.threeMode = settings.threeMode === "none" ? "zslant" : settings.threeMode;
    settings.graphicMode = "retro-signal";
    settings.graphicBrushMode = "trace";
    settings.electricMode = cut > 0.35 ? "short" : "arcs";
    settings.impulseMode = "spark";
    settings.strokeMode = "broken";
    settings.slice += cut * 135;
    settings.shear += (snare - kick * 0.25) * 88 * amount;
    settings.blockShift += cut * 92;
    settings.charFragment += cut * 116;
    settings.charLetterRotate += cut * 64;
    settings.motionStrobe += cut * 42;
    setAudioMax(settings, "strokeBreak", 52 + cut * 92, 190);
    setAudioMax(settings, "graphicDensity", 30 + cut * 88, 170);
    setAudioMax(settings, "electricArcs", 3 + cut * 10, 18);
    setAudioMax(settings, "impulseDebris", 44 + cut * 112, 200);
  } else if (mode === "dustbloom") {
    const dust = clamp01(Math.max(hat, treble, bands.centroid || 0) * amount);
    settings.audioOverlayMode = "dustbloom";
    settings.audioNoiseBloom = dust;
    settings.charMode = settings.charMode === "off" ? "electricbody" : settings.charMode;
    settings.graphicMode = "retro-snow";
    settings.graphicBrushMode = "packet";
    settings.electricMode = dust > 0.42 ? "corona" : "static";
    settings.impulseMode = "spark";
    settings.strokeMode = settings.strokeMode === "solid" ? "beads" : settings.strokeMode;
    settings.textureMode = settings.textureMode === "none" ? "dotfield" : settings.textureMode;
    settings.dotJitter += dust * 18;
    settings.dotDropout += dust * 28;
    settings.edgeImpulse += dust * 126;
    settings.edgeBreak += dust * 78;
    settings.glow += dust * 48;
    settings.charInkSpread += dust * 48;
    setAudioMax(settings, "textureAmount", 38 + dust * 96, 180);
    setAudioMax(settings, "graphicDensity", 42 + dust * 110, 210);
    setAudioMax(settings, "graphicSpread", 42 + dust * 120, 220);
    setAudioMax(settings, "electricStatic", 48 + dust * 112, 210);
    setAudioMax(settings, "impulseSparks", 46 + dust * 118, 220);
  } else if (mode === "drumletters") {
    const kit = clamp01(Math.max(kick, snare, hat, hit) * amount);
    settings.audioOverlayMode = "drumletters";
    settings.charMode = "securitypulse";
    settings.graphicMode = kick > snare ? "retro-bursts" : hat > 0.34 ? "retro-snow" : "retro-terminal";
    settings.graphicBrushMode = kick > snare ? "star" : "node";
    settings.electricMode = hat > 0.34 ? "static" : "polarity";
    settings.impulseMode = kick > 0.28 ? "spark" : "mono";
    settings.audioLetterDeltas = audioLetterDeltas(bands, textLetters().length, {
      intensity: Math.max(0.5, amount * 1.35),
      mode: "drumglyph",
    });
    settings.charStemStretch += kick * 118 * amount;
    settings.charLetterRotate += snare * 74 * amount;
    settings.charBaselineDrift += (kick - hat) * 82 * amount;
    settings.charEdgeRipple += hat * 112 * amount;
    settings.charFragment += snare * 72 * amount;
    settings.motionCellJitter = Math.max(settings.motionCellJitter || 0, kit * 34);
    setAudioMax(settings, "graphicDensity", 28 + kit * 94, 190);
    setAudioMax(settings, "impulseRays", 32 + kick * 98 * amount, 190);
    setAudioMax(settings, "electricStatic", 28 + hat * 94 * amount, 180);
  } else if (mode === "quietcharge") {
    const energy = clamp01((bass * 0.36 + mid * 0.28 + treble * 0.26 + hit * 0.36) * amount);
    const quiet = clamp01(1 - energy * 1.35);
    const release = clamp01(Math.max(hit, drop * 1.25) * amount);
    settings.audioOverlayMode = "quietcharge";
    settings.audioQuietCharge = Math.max(quiet, release);
    settings.charMode = release > 0.28 ? "electricbody" : "securitypulse";
    settings.graphicMode = release > 0.25 ? "retro-all" : "retro-dust";
    settings.graphicBrushMode = release > 0.25 ? "star" : "packet";
    settings.electricMode = release > 0.28 ? "overload" : "hum";
    settings.impulseMode = release > 0.28 ? "full" : "field";
    settings.charCoreLock = Math.max(settings.charCoreLock || 0, quiet * 70);
    settings.glow += quiet * 34 + release * 54;
    settings.edgeImpulse += release * 120;
    settings.ripple += release * 84;
    settings.vectorPull += release * 96;
    setAudioMax(settings, "graphicDensity", 18 + quiet * 34 + release * 112, 190);
    setAudioMax(settings, "electricVoltage", 28 + quiet * 44 + release * 112, 210);
    setAudioMax(settings, "impulseField", 38 + quiet * 76 + release * 96, 210);
    setAudioMax(settings, "impulseDebris", 22 + release * 112, 210);
  }

  const reactorPulse = clamp01((hit * 0.95 + drop * 0.82 + bass * 0.32 + treble * 0.28) * amount);
  if (reactorPulse > 0.015) {
    settings.lettersOnly = false;
    if (settings.graphicMode === "off") {
      settings.graphicMode = reactorPulse > 0.42 ? "retro-bursts" : "retro-bands";
    }
    settings.graphicPulse += reactorPulse * 42;
    settings.graphicJitter += reactorPulse * 38;
    settings.graphicSpread += reactorPulse * 52;
    settings.graphicLength += Math.max(mid, treble, hit) * 42 * amount;
    settings.motionNoise += reactorPulse * 18;
    setAudioMax(settings, "graphicDensity", Math.max(base.graphicDensity || 0, 24) + reactorPulse * 96, 210);
    setAudioMax(settings, "impulseSparks", Math.max(base.impulseSparks || 0, 18) + Math.max(hit, treble) * 86 * amount, 210);
    setAudioMax(settings, "impulseTicks", Math.max(base.impulseTicks || 0, 18) + treble * 82 * amount, 210);
    setAudioMax(settings, "electricStatic", Math.max(base.electricStatic || 0, 16) + Math.max(hit, treble) * 72 * amount, 190);
    if (settings.photoMode && settings.photoLoaded) {
      settings.photoWarp += reactorPulse * 44;
      settings.photoGlitch += Math.max(hit, drop) * 38 * amount;
      settings.photoChannelShift += treble * 32 * amount;
      settings.photoGrain += Math.max(treble, hit) * 18 * amount;
      settings.photoScale += bass * 8 * amount;
    }
  }
}

function ensureAudioBandsSnapshot(settings, bands) {
  if (settings.audioBands) return settings.audioBands;
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [
    bands.bass,
    bands.bass,
    bands.mid,
    bands.snare,
    bands.treble,
    bands.hat,
    bands.onset,
    bands.drop,
  ];
  settings.audioBands = {
    bass: clamp01(bands.bass || 0),
    mid: clamp01(bands.mid || 0),
    treble: clamp01(bands.treble || 0),
    kick: clamp01(bands.kick || 0),
    snare: clamp01(bands.snare || 0),
    hat: clamp01(bands.hat || 0),
    hit: clamp01(Math.max(bands.kick || 0, bands.snare || 0, bands.onset || 0, (bands.drop || 0) * 1.1)),
    drop: clamp01(bands.drop || 0),
    onset: clamp01(bands.onset || 0),
    centroid: clamp01(bands.centroid || 0),
    level: clamp01(bands.level || 0),
    rms: clamp01(bands.rms || 0),
    stereo: clamp01(bands.stereo || 0),
    bpm: bands.bpm || 0,
    multi,
  };
  return settings.audioBands;
}

function applyAudioChoreography(settings, base, bands) {
  const roleMode = settings.audioRoleMode || "classic";
  const roleActive = roleMode && roleMode !== "classic";
  const enabled = roleActive || settings.audioReadableChaos || settings.audioBrush || settings.audioDropScene || settings.audioOutline;
  if (!enabled) return;
  const snapshot = ensureAudioBandsSnapshot(settings, bands);
  const amount = Math.max(0, Number(settings.audioModeAmount || 0) / 100);
  const kick = snapshot.kick;
  const snare = snapshot.snare;
  const hat = snapshot.hat;
  const bass = snapshot.bass;
  const mid = snapshot.mid;
  const treble = snapshot.treble;
  const drop = snapshot.drop;
  const hit = snapshot.hit;
  const energy = clamp01(bass * 0.45 + mid * 0.28 + treble * 0.24 + hit * 0.42 + drop * 0.55);
  settings.audioReactorActive = true;
  if (!settings.audioOverlayMode || settings.audioOverlayMode === "off") settings.audioOverlayMode = "choreo";

  if (roleMode === "textlocked" || roleMode === "graphiconly") {
    settings.readableBlast = true;
    settings.readableTextLock = Math.max(settings.readableTextLock || 0, roleMode === "graphiconly" ? 96 : 90);
    settings.readableBlastMode = roleMode === "graphiconly" ? "storm" : "scanner";
    settings.readableBlastAmount = Math.max(settings.readableBlastAmount || 0, 140 + Math.max(hit, drop, treble) * 78);
    settings.readableBlastAudio = Math.max(settings.readableBlastAudio || 0, 175 + drop * 55);
    settings.readableBlastDensity = Math.max(settings.readableBlastDensity || 0, 125 + Math.max(mid, treble) * 76);
    settings.graphicMode = treble > 0.34 ? "retro-snow" : drop > 0.2 ? "retro-all" : "retro-signal";
    settings.graphicBrushMode = treble > 0.34 ? "packet" : "trace";
    settings.electricMode = settings.electricMode === "off" ? "scope" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "field" : settings.impulseMode;
    setAudioMax(settings, "graphicDensity", 48 + Math.max(hit, treble, drop) * 122 * amount, 230);
    setAudioMax(settings, "lineWork", 42 + mid * 112 * amount, 220);
    setAudioMax(settings, "overlayDensity", 42 + treble * 112 * amount, 220);
  } else if (roleMode === "contourkit") {
    settings.audioOutline = true;
    settings.strokeAlign = "outside";
    settings.strokeMode = hat > 0.34 ? "pulsebeads" : snare > 0.28 ? "broken" : "edgedots";
    settings.outlineLayers = Math.max(settings.outlineLayers || 1, 2 + Math.round(Math.max(kick, snare, hat) * 3));
    settings.strokeWidth = Math.max(settings.strokeWidth || 0, 5 + kick * 18 + snare * 8);
    settings.strokeOffset += kick * 18;
    settings.strokeBreak += snare * 78 + hat * 38;
    settings.edgeImpulse += hat * 120 + kick * 42;
    settings.edgeClump += kick * 72;
    settings.edgeSpread += hat * 44;
  } else if (roleMode === "dropscene") {
    settings.audioDropScene = true;
    settings.audioDropSceneMode = drop > 0.18 ? (bass > treble ? "overload" : "mono") : "scanner";
  }

  if (settings.audioReadableChaos) {
    const lock = Math.max(0, Number(settings.audioReadableLock || 92));
    const graphicPower = clamp01((energy + Math.max(drop, hit) * 0.7) * amount);
    settings.readableBlast = true;
    settings.readableTextLock = Math.max(settings.readableTextLock || 0, lock);
    settings.readableBlastMode = drop > 0.22 ? "storm" : hat > 0.36 ? "sparks" : mid > bass ? "scanner" : "field";
    settings.readableBlastAmount = Math.max(settings.readableBlastAmount || 0, 126 + graphicPower * 82);
    settings.readableBlastAudio = Math.max(settings.readableBlastAudio || 0, 165 + hit * 62 + drop * 55);
    settings.readableBlastDensity = Math.max(settings.readableBlastDensity || 0, 112 + Math.max(hat, mid, drop) * 82);
    settings.graphicMode = settings.graphicMode === "off" ? "retro-signal" : settings.graphicMode;
    settings.electricMode = settings.electricMode === "off" ? "scope" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "field" : settings.impulseMode;
    setAudioMax(settings, "graphicDensity", 38 + graphicPower * 108, 210);
    setAudioMax(settings, "lineWork", 40 + mid * 98 * amount, 190);
    setAudioMax(settings, "overlayDensity", 30 + hat * 100 * amount, 190);
  }

  if (settings.audioDropScene) {
    const scene = settings.audioDropSceneMode || "overload";
    const power = clamp01(Math.max(drop * 1.42, hit * 0.78, kick * 0.58) * amount);
    settings.audioDropScenePower = power;
    if (power > 0.08) {
      settings.lettersOnly = false;
      settings.motionScale = (settings.motionScale || 1) + power * 0.14;
      settings.glow += power * 42;
      if (scene === "scanner") {
        settings.graphicMode = "retro-terminal";
        settings.graphicBrushMode = "trace";
        settings.electricMode = "scope";
        settings.impulseMode = "contour";
        settings.filterMode = settings.filterMode === "none" ? "lcd" : settings.filterMode;
        settings.blockShift += power * 82;
        settings.charSignalTear += power * 96;
        setAudioMax(settings, "lineWork", 74 + power * 92, 210);
        setAudioMax(settings, "impulseTopo", 64 + power * 104, 220);
      } else if (scene === "mono") {
        settings.graphicMode = "retro-all";
        settings.graphicBrushMode = "packet";
        settings.electricMode = "static";
        settings.impulseMode = "mono";
        settings.filterMode = "threshold";
        settings.fillColor = "#ffffff";
        settings.strokeColor = "#ffffff";
        settings.meshColor = "#ffffff";
        settings.graphicColor = "#ffffff";
        if (!settings.transparent) settings.backgroundColor = "#000000";
        settings.pixelate = Math.max(settings.pixelate || 1, 2 + Math.round(power * 4));
        setAudioMax(settings, "impulseBit", 76 + power * 104, 220);
        setAudioMax(settings, "graphicDensity", 58 + power * 116, 220);
      } else if (scene === "circuit") {
        settings.graphicMode = "retro-bands";
        settings.graphicBrushMode = "node";
        settings.electricMode = "busgrid";
        settings.impulseMode = "field";
        settings.textureMode = settings.textureMode === "none" ? "pcb" : settings.textureMode;
        settings.strokeMode = settings.strokeMode === "solid" ? "boxed" : settings.strokeMode;
        setAudioMax(settings, "electricTraces", 84 + power * 110, 220);
        setAudioMax(settings, "electricCurrent", 60 + power * 95, 210);
        setAudioMax(settings, "impulseTicks", 70 + power * 98, 220);
      } else {
        settings.graphicMode = "retro-all";
        settings.graphicBrushMode = "star";
        settings.electricMode = "overload";
        settings.impulseMode = "full";
        settings.threeMode = settings.threeMode === "none" ? "electric" : settings.threeMode;
        settings.vectorPull += power * 120;
        settings.tunnelWarp += power * 96;
        settings.motionStrobe += power * 54;
        setAudioMax(settings, "electricOverload", 72 + power * 118, 230);
        setAudioMax(settings, "impulseRays", 70 + power * 120, 230);
        setAudioMax(settings, "impulseDebris", 58 + power * 112, 220);
        setAudioMax(settings, "graphicGlow", 50 + power * 96, 180);
      }
    }
  }

  if (settings.audioOutline) {
    const drive = Math.max(0, Number(settings.audioOutlineAmount || 120) / 100);
    const pulse = clamp01(Math.max(kick * 1.15, snare * 0.92, hat * 0.72, drop * 1.25) * drive);
    settings.audioOutlinePulse = pulse;
    settings.strokeAlign = "outside";
    if (settings.strokeMode === "solid" || settings.strokeMode === "double") {
      settings.strokeMode = hat > 0.34 ? "beads" : snare > 0.32 ? "broken" : "double";
    }
    settings.strokeWidth = Math.max(settings.strokeWidth || 0, 4 + pulse * 18 + bass * 8 * drive);
    settings.strokeOffset += kick * 16 * drive;
    settings.outlineLayers = Math.max(settings.outlineLayers || 1, 2 + Math.round(pulse * 3));
    settings.outlineGap = Math.max(settings.outlineGap || 0, 4 + hat * 12 * drive + drop * 8);
    settings.strokeBreak += snare * 64 * drive + hat * 34 * drive;
    settings.edgeImpulse += (hat * 92 + kick * 44 + drop * 60) * drive;
    settings.edgeClump += kick * 55 * drive;
    settings.edgeSpread += Math.max(hat, treble) * 34 * drive;
    setAudioMax(settings, "edgeDotSize", 12 + Math.max(kick, hat) * 20 * drive, 48);
    setAudioMax(settings, "impulseTicks", 34 + hat * 100 * drive, 210);
  }

  if (settings.audioBrush) {
    settings.lettersOnly = false;
    settings.audioBrushActive = true;
    settings.audioBrushPower = clamp01(Math.max(hit, mid * 0.6, treble * 0.72, drop) * Math.max(0, Number(settings.audioBrushAmount || 115) / 100));
    settings.graphicMode = settings.graphicMode === "off" ? "retro-signal" : settings.graphicMode;
    settings.graphicBrushMode = settings.audioBrushMode === "dust" ? "packet" : settings.audioBrushMode === "stars" ? "star" : settings.audioBrushMode === "scanner" ? "trace" : "impulse";
    setAudioMax(settings, "graphicDensity", 28 + settings.audioBrushPower * 96, 190);
    setAudioMax(settings, "graphicLength", 42 + settings.audioBrushPower * 116, 220);
    setAudioMax(settings, "graphicSpread", 42 + Math.max(treble, drop) * 110, 220);
  }
}

function syncCameraUI() {
  const on = Boolean(cameraStream);
  if (controls.cameraStatus) {
    const level = Math.round(clamp01(cameraMotion.energy) * 100);
    const armed = Boolean(controls.cameraReactiveToggle?.checked || controls.cameraPreviewToggle?.checked || controls.cameraStageToggle?.checked);
    controls.cameraStatus.textContent = on ? `live ${level}%` : cameraStatusOverride || (armed ? "ready" : "off");
  }
  if (controls.cameraMeterFill) {
    controls.cameraMeterFill.style.setProperty("--camera-meter", `${Math.round(clamp01(cameraMotion.energy) * 100)}%`);
  }
  [
    [controls.cameraHeadMeter, cameraMotion.head],
    [controls.cameraLeftHandMeter, cameraMotion.leftHand],
    [controls.cameraRightHandMeter, cameraMotion.rightHand],
  ].forEach(([meter, value]) => {
    if (meter) meter.style.setProperty("--body-meter", `${Math.round(clamp01(value) * 100)}%`);
  });
  if (controls.cameraVectorReadout) {
    controls.cameraVectorReadout.textContent = `head ${Math.round(cameraMotion.head * 100)} · L ${Math.round(cameraMotion.leftHand * 100)} · R ${Math.round(cameraMotion.rightHand * 100)}`;
  }
  if (controls.cameraPreviewPanel) {
    const visible = Boolean(controls.cameraPreviewToggle?.checked);
    controls.cameraPreviewPanel.classList.toggle("active", visible);
    controls.cameraPreviewPanel.setAttribute("aria-hidden", visible ? "false" : "true");
    controls.cameraPreviewPanel.style.setProperty("--camera-x", `${Math.round(cameraMotion.x * 100)}%`);
    controls.cameraPreviewPanel.style.setProperty("--camera-y", `${Math.round(cameraMotion.y * 100)}%`);
  }
  if (buttons.cameraToggle) {
    buttons.cameraToggle.classList.toggle("active", on);
    buttons.cameraToggle.lastChild.nodeValue = on ? " Stop camera" : " Start camera";
  }
}

function analyzeCameraFrame(now = performance.now()) {
  if (!cameraStream) return;
  cameraRaf = requestAnimationFrame(analyzeCameraFrame);
  if (cameraVideo.readyState < 2 || now - cameraLastSampleAt < 52) return;
  cameraLastSampleAt = now;
  const w = cameraSampleCanvas.width;
  const h = cameraSampleCanvas.height;
  try {
    cameraSampleCtx.drawImage(cameraVideo, 0, 0, w, h);
  } catch (error) {
    return;
  }
  const image = cameraSampleCtx.getImageData(0, 0, w, h);
  const data = image.data;
  if (!cameraPrevPixels || cameraPrevPixels.length !== data.length / 4) {
    cameraPrevPixels = new Uint8ClampedArray(data.length / 4);
    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      cameraPrevPixels[p] = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    }
    syncCameraUI();
    return;
  }

  const sensitivity = Math.max(0.2, Number(controls.cameraSensitivity?.value || 115) / 100);
  const decay = Math.max(0.05, Math.min(0.95, Number(controls.cameraDecay?.value || 42) / 100));
  const threshold = Math.max(5, 26 / sensitivity);
  let diffTotal = 0;
  let activeCount = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let headEnergy = 0;
  let headX = 0;
  let headY = 0;
  let leftHandEnergy = 0;
  let leftHandX = 0;
  let leftHandY = 0;
  let rightHandEnergy = 0;
  let rightHandX = 0;
  let rightHandY = 0;
  let lowerEnergy = 0;
  let brightness = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const luma = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    const diff = Math.abs(luma - cameraPrevPixels[p]);
    cameraPrevPixels[p] = luma;
    brightness += luma;
    diffTotal += diff;
    if (diff > threshold) {
      const x = p % w;
      const y = Math.floor(p / w);
      const weight = diff - threshold;
      activeCount += weight;
      cx += x * weight;
      cy += y * weight;
      sx += x * x * weight;
      sy += y * y * weight;
      const nx = 1 - x / w;
      const ny = y / h;
      const headWeight = Math.exp(-((nx - 0.5) ** 2) * 18 - ((ny - 0.24) ** 2) * 28);
      const leftWeight = Math.exp(-((nx - 0.18) ** 2) * 18 - ((ny - 0.58) ** 2) * 9) + (nx < 0.45 && ny > 0.28 ? 0.32 : 0);
      const rightWeight = Math.exp(-((nx - 0.82) ** 2) * 18 - ((ny - 0.58) ** 2) * 9) + (nx > 0.55 && ny > 0.28 ? 0.32 : 0);
      const lowerWeight = ny > 0.56 ? 0.75 + ny * 0.45 : Math.max(0, (ny - 0.42) * 1.2);
      const headSignal = weight * headWeight;
      const leftSignal = weight * leftWeight;
      const rightSignal = weight * rightWeight;
      const lowerSignal = weight * lowerWeight;
      headEnergy += headSignal;
      headX += nx * headSignal;
      headY += ny * headSignal;
      leftHandEnergy += leftSignal;
      leftHandX += nx * leftSignal;
      leftHandY += ny * leftSignal;
      rightHandEnergy += rightSignal;
      rightHandX += nx * rightSignal;
      rightHandY += ny * rightSignal;
      lowerEnergy += lowerSignal;
    }
  }
  const avgDiff = diffTotal / Math.max(1, w * h);
  const raw = clamp01((avgDiff * sensitivity) / 24);
  const retention = 0.97 - decay * 0.58;
  cameraMotion.raw = raw;
  cameraMotion.energy = Math.max(raw, cameraMotion.energy * retention);
  cameraMotion.brightness = clamp01(brightness / Math.max(1, w * h * 255));
  if (activeCount > 0) {
    const oldX = cameraMotion.x;
    const oldY = cameraMotion.y;
    const centerX = cx / activeCount;
    const centerY = cy / activeCount;
    const nextX = clamp01(1 - centerX / w);
    const nextY = clamp01(centerY / h);
    const varX = Math.max(0, sx / activeCount - centerX * centerX);
    const varY = Math.max(0, sy / activeCount - centerY * centerY);
    cameraMotion.lastX = oldX;
    cameraMotion.lastY = oldY;
    cameraMotion.x = nextX;
    cameraMotion.y = nextY;
    cameraMotion.velocity = Math.max(cameraMotion.velocity * retention, clamp01(Math.hypot(nextX - oldX, nextY - oldY) * 2.8));
    cameraMotion.spreadX = Math.max(cameraMotion.spreadX * retention, clamp01((Math.sqrt(varX) / w) * 2.4));
    cameraMotion.spreadY = Math.max(cameraMotion.spreadY * retention, clamp01((Math.sqrt(varY) / h) * 2.4));
    cameraMotion.size = Math.max(cameraMotion.size * retention, clamp01(activeCount / Math.max(1, w * h * 18)));
  } else {
    cameraMotion.velocity *= retention;
    cameraMotion.spreadX *= retention;
    cameraMotion.spreadY *= retention;
    cameraMotion.size *= retention;
  }
  const zoneScale = Math.max(1, w * h * 9);
  const nextHead = clamp01((headEnergy * sensitivity) / zoneScale);
  const nextLeft = clamp01((leftHandEnergy * sensitivity) / zoneScale);
  const nextRight = clamp01((rightHandEnergy * sensitivity) / zoneScale);
  const nextLower = clamp01((lowerEnergy * sensitivity) / zoneScale);
  const sideY = activeCount > 0 ? cameraMotion.y : 0.5;
  const sideX = activeCount > 0 ? cameraMotion.x : 0.5;
  const sideGate = clamp01((sideY - 0.18) / 0.48);
  const fallbackLeft = raw * sideGate * clamp01((0.62 - sideX) / 0.34);
  const fallbackRight = raw * sideGate * clamp01((sideX - 0.38) / 0.34);
  cameraMotion.head = Math.max(cameraMotion.head * retention, nextHead);
  cameraMotion.leftHand = Math.max(cameraMotion.leftHand * retention, nextLeft, fallbackLeft);
  cameraMotion.rightHand = Math.max(cameraMotion.rightHand * retention, nextRight, fallbackRight);
  cameraMotion.lower = Math.max(cameraMotion.lower * retention, nextLower);
  cameraMotion.hands = Math.max(cameraMotion.leftHand, cameraMotion.rightHand);
  if (headEnergy > 0) {
    cameraMotion.headX = clamp01(headX / headEnergy);
    cameraMotion.headY = clamp01(headY / headEnergy);
  }
  if (leftHandEnergy > 0) {
    cameraMotion.leftHandX = clamp01(leftHandX / leftHandEnergy);
    cameraMotion.leftHandY = clamp01(leftHandY / leftHandEnergy);
  }
  if (rightHandEnergy > 0) {
    cameraMotion.rightHandX = clamp01(rightHandX / rightHandEnergy);
    cameraMotion.rightHandY = clamp01(rightHandY / rightHandEnergy);
  }
  cameraMotion.active = cameraMotion.energy > 0.008 || cameraMotion.head > 0.01 || cameraMotion.hands > 0.01;
  cameraMotion.lastAt = now;
  syncCameraUI();
  if (controls.cameraStageToggle?.checked || (controls.cameraReactiveToggle?.checked && cameraMotion.active)) queueRender();
}

async function startCameraReactor() {
  if (cameraStream) return;
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("camera unavailable");
    cameraStatusOverride = "unavailable";
    syncCameraUI();
    return;
  }
  try {
    cameraStatusOverride = "";
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 24, max: 30 },
        facingMode: "user",
      },
      audio: false,
    });
    cameraVideo.srcObject = cameraStream;
    if (controls.cameraPreviewVideo) controls.cameraPreviewVideo.srcObject = cameraStream;
    await cameraVideo.play();
    if (controls.cameraPreviewVideo) {
      try { await controls.cameraPreviewVideo.play(); } catch (error) {}
    }
    cameraPrevPixels = null;
    cameraLastSampleAt = 0;
    cameraMotion.energy = 0;
    cameraMotion.raw = 0;
    cameraMotion.active = true;
    cameraMotion.head = 0;
    cameraMotion.leftHand = 0;
    cameraMotion.rightHand = 0;
    cameraMotion.lower = 0;
    cameraMotion.hands = 0;
    if (controls.cameraReactiveToggle) controls.cameraReactiveToggle.checked = true;
    if (controls.cameraStageToggle) controls.cameraStageToggle.checked = true;
    if (controls.lettersOnlyToggle) controls.lettersOnlyToggle.checked = false;
    if (!cameraRaf) cameraRaf = requestAnimationFrame(analyzeCameraFrame);
    setStatus("camera reactor live");
  } catch (error) {
    console.warn("camera start failed", error);
    cameraStream = null;
    cameraStatusOverride = "blocked";
    if (controls.cameraReactiveToggle) controls.cameraReactiveToggle.checked = false;
    setStatus("camera permission blocked");
  }
  syncCameraUI();
  queueRender();
}

function stopCameraReactor() {
  if (cameraRaf) {
    cancelAnimationFrame(cameraRaf);
    cameraRaf = 0;
  }
  if (cameraStream) {
    cameraStream.getTracks().forEach((track) => track.stop());
  }
  cameraStream = null;
  cameraStatusOverride = "";
  cameraVideo.srcObject = null;
  if (controls.cameraPreviewVideo) controls.cameraPreviewVideo.srcObject = null;
  cameraPrevPixels = null;
  cameraMotion.active = false;
  cameraMotion.energy = 0;
  cameraMotion.raw = 0;
  cameraMotion.velocity = 0;
  cameraMotion.size = 0;
  cameraMotion.spreadX = 0;
  cameraMotion.spreadY = 0;
  cameraMotion.head = 0;
  cameraMotion.leftHand = 0;
  cameraMotion.rightHand = 0;
  cameraMotion.lower = 0;
  cameraMotion.hands = 0;
  syncCameraUI();
  setStatus("camera reactor off");
  queueRender();
}

function toggleCameraReactor() {
  if (cameraStream) stopCameraReactor();
  else void startCameraReactor();
}

function armCameraVideoLayer(options = {}) {
  if (controls.cameraStageToggle) controls.cameraStageToggle.checked = true;
  if (options.reactive && controls.cameraReactiveToggle) controls.cameraReactiveToggle.checked = true;
  if (controls.lettersOnlyToggle) controls.lettersOnlyToggle.checked = false;
  if (!cameraStream) setStatus("camera reactor: нажми Start camera");
  syncCameraUI();
  syncToggleButtons();
}

function applyCameraReactor(settings, base) {
  if (!settings.cameraReactive || !cameraMotion.active) return;
  const amount = Math.max(0, Number(settings.cameraAmount || 0) / 100);
  if (amount <= 0.005) return;
  const head = clamp01(cameraMotion.head * 1.95);
  const leftHand = clamp01(cameraMotion.leftHand * 2.15);
  const rightHand = clamp01(cameraMotion.rightHand * 2.15);
  const hands = Math.max(leftHand, rightHand);
  const lower = clamp01(cameraMotion.lower * 1.45);
  const handBalance = clamp01(rightHand + 0.001) - clamp01(leftHand + 0.001);
  const motion = clamp01((cameraMotion.energy * 1.12 + head * 0.42 + hands * 0.55 + cameraMotion.velocity * 0.35) * amount);
  if (motion <= 0.008) return;
  const mode = settings.cameraReactionMode || "pulse";
  const cx = cameraMotion.x - 0.5;
  const cy = cameraMotion.y - 0.5;
  const speed = clamp01(cameraMotion.velocity * 1.55 + hands * 0.28);
  const body = clamp01(cameraMotion.size * 1.15 + lower * 0.32);
  const spread = clamp01((cameraMotion.spreadX + cameraMotion.spreadY) * 0.75);
  const sparks = Math.max(0, Number(settings.cameraSparks || 0) / 100);

  settings.cameraMotionPower = motion;
  settings.lettersOnly = false;
  settings.layerGraphicsVisible = true;
  settings.layerImpulseVisible = true;
  settings.layerElectricVisible = true;
  settings.graphicMode = settings.graphicMode === "off" ? "retro-bursts" : settings.graphicMode;
  settings.graphicPulse += motion * 80 + hands * 46;
  settings.graphicJitter += motion * 82 + hands * 64;
  settings.graphicSpread += motion * 92 + hands * 78;
  settings.motionNoise += motion * 42 + speed * 28;
  settings.motionCells += motion * 42 + lower * 28;
  settings.motionScale = (settings.motionScale || 1) + motion * 0.1 + head * 0.05;
  settings.shear += handBalance * 36 * motion;
  settings.arc += (head - lower * 0.4) * 26;
  settings.bulge += head * 38;
  settings.ripple += Math.max(head, hands) * 34;
  setAudioMax(settings, "graphicDensity", Math.max(base.graphicDensity || 0, 32) + motion * 130 + hands * 70, 250);
  setAudioMax(settings, "impulseSparks", Math.max(base.impulseSparks || 0, 18) + (motion * 118 + hands * 95) * sparks, 250);
  setAudioMax(settings, "electricStatic", Math.max(base.electricStatic || 0, 16) + motion * 96 + head * 62, 230);
  setAudioMax(settings, "electricArcs", Math.max(base.electricArcs || 0, 0) + hands * 10 * sparks, 18);
  setAudioMax(settings, "impulseRings", Math.max(base.impulseRings || 0, 0) + head * 110, 230);

  if (mode === "silhouette") {
    settings.strokeMode = settings.strokeMode === "solid" ? "edgedots" : settings.strokeMode;
    settings.textureMode = settings.textureMode === "none" ? "dotfield" : settings.textureMode;
    settings.impulseMode = settings.impulseMode === "off" ? "contour" : settings.impulseMode;
    settings.graphicMode = "retro-snow";
    settings.edgeImpulse += motion * 130 + head * 84;
    settings.edgeClump += motion * 72 + head * 42;
    settings.edgeBreak += motion * 56 + hands * 38;
    settings.dotJitter += motion * 16 + speed * 18;
    settings.edgeSpread += Math.max(head, hands) * 28;
    setAudioMax(settings, "graphicSpread", 80 + motion * 130 + hands * 70, 250);
    setAudioMax(settings, "impulseTopo", 44 + motion * 92 + head * 90, 230);
  } else if (mode === "spark") {
    settings.graphicMode = "retro-bursts";
    settings.graphicBrushMode = "star";
    settings.electricMode = settings.electricMode === "off" ? "short" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "spark" : settings.impulseMode;
    settings.blockShift += motion * 65 + hands * 70;
    settings.slice += motion * 58 + Math.abs(handBalance) * 54;
    settings.graphicDrift += handBalance * 92;
    setAudioMax(settings, "electricArcs", 4 + (motion + hands) * 10, 18);
    setAudioMax(settings, "electricVoltage", 52 + motion * 98 + hands * 76, 240);
    setAudioMax(settings, "impulseRays", 36 + (motion * 112 + hands * 126) * sparks, 250);
    setAudioMax(settings, "graphicGlow", motion * 70 + hands * 50, 180);
  } else if (mode === "burst") {
    settings.graphicMode = "retro-bursts";
    settings.graphicBrushMode = "star";
    settings.impulseMode = settings.impulseMode === "off" ? "spark" : settings.impulseMode;
    settings.electricMode = settings.electricMode === "off" ? "overload" : settings.electricMode;
    settings.motionZoom += (motion + body + lower * 0.8) * 38;
    settings.motionStrobe += speed * 32 + hands * 22;
    settings.trail += speed * 22 + hands * 12;
    settings.threeDepth += head * 28;
    setAudioMax(settings, "impulseSparks", 42 + (motion + speed + hands) * 130 * sparks, 260);
    setAudioMax(settings, "electricOverload", 38 + (motion + body + lower) * 96, 240);
    setAudioMax(settings, "graphicDensity", 50 + spread * 130 + hands * 80, 260);
  } else if (mode === "puppet") {
    settings.graphicMode = "retro-comet";
    settings.graphicBrushMode = "impulse";
    settings.impulseMode = settings.impulseMode === "off" ? "field" : settings.impulseMode;
    settings.vectorPull += (cx * 190 + handBalance * 135) * motion;
    settings.fanWarp += (cy * 170 + (leftHand - rightHand) * 80) * motion;
    settings.charBaselineDrift += cy * 130 * motion + head * 44;
    settings.charLetterRotate += cx * 42 * motion + handBalance * 22;
    settings.charWidthFlux += speed * 82 + hands * 52;
    settings.shear += cx * 52 * motion + handBalance * 46;
    settings.perspective += cy * 44 * motion + head * 30;
    setAudioMax(settings, "impulseBend", 38 + body * 90 + hands * 70, 230);
    setAudioMax(settings, "graphicDrift", Math.abs(cx) * 160 + speed * 90 + Math.abs(handBalance) * 120, 240);
  } else if (mode === "halo") {
    settings.graphicMode = "retro-bands";
    settings.graphicBrushMode = "node";
    settings.electricMode = settings.electricMode === "off" ? "corona" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "full" : settings.impulseMode;
    settings.bulge += body * 64 + head * 74;
    settings.ripple += motion * 86 + head * 94;
    settings.arc += cy * 62 * motion + (cameraMotion.headY - 0.28) * 90 * head;
    settings.glow += head * 42;
    setAudioMax(settings, "impulseRings", 44 + (motion + body + head) * 118, 260);
    setAudioMax(settings, "electricNeon", 34 + motion * 96 + head * 110, 250);
    setAudioMax(settings, "graphicGlow", 34 + motion * 96 + head * 96, 250);
  } else if (mode === "shards") {
    settings.graphicMode = "retro-signal";
    settings.graphicBrushMode = "packet";
    settings.electricMode = settings.electricMode === "off" ? "short" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "spark" : settings.impulseMode;
    settings.slice += speed * 92 + hands * 70;
    settings.blockShift += motion * 96 + hands * 86;
    settings.jitter += speed * 18 + hands * 14;
    settings.shear += handBalance * 58;
    settings.stageShards = true;
    setAudioMax(settings, "graphicLength", 80 + speed * 118 + hands * 88, 260);
    setAudioMax(settings, "graphicDash", 40 + speed * 110 + hands * 72, 240);
    setAudioMax(settings, "impulseDebris", 50 + (speed + spread + hands) * 112 * sparks, 260);
  } else if (mode === "freeze") {
    settings.graphicMode = "retro-terminal";
    settings.graphicBrushMode = "trace";
    settings.filterMode = settings.filterMode === "none" ? "threshold" : settings.filterMode;
    settings.motionSmooth = false;
    settings.motionPosterize += 8 + speed * 18 + head * 8;
    settings.motionStrobe += 12 + motion * 22 + hands * 18;
    settings.pixelate += 1 + speed * 3 + head * 2;
    settings.charStepQuantize += motion * 88 + head * 54;
    settings.charSignalTear += speed * 96 + hands * 88;
    setAudioMax(settings, "lineWork", 52 + motion * 120 + head * 80, 250);
    setAudioMax(settings, "overlayDensity", 40 + speed * 108 + hands * 90, 240);
  } else if (mode === "scanner") {
    settings.graphicMode = "retro-terminal";
    settings.graphicBrushMode = "trace";
    settings.electricMode = settings.electricMode === "off" ? "scope" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "mono" : settings.impulseMode;
    settings.filterMode = settings.filterMode === "none" ? "lcd" : settings.filterMode;
    settings.motionScan += motion * 82 + head * 58;
    settings.motionPosterize += motion > 0.2 ? 4 + head * 4 : 0;
    settings.charSignalTear += motion * 78 + hands * 62;
    setAudioMax(settings, "lineWork", 42 + motion * 110 + head * 82, 240);
    setAudioMax(settings, "overlayDensity", 26 + motion * 84 + hands * 64, 210);
    setAudioMax(settings, "impulseTicks", 54 + motion * 92 + Math.max(leftHand, rightHand) * 84, 240);
  } else if (mode === "mirror") {
    settings.graphicMode = "retro-comet";
    settings.graphicBrushMode = "node";
    settings.electricMode = settings.electricMode === "off" ? "magnetic" : settings.electricMode;
    settings.impulseMode = settings.impulseMode === "off" ? "field" : settings.impulseMode;
    settings.vectorPull += cx * 150 * motion + handBalance * 110;
    settings.fanWarp += cy * 140 * motion + (leftHand - rightHand) * 60;
    settings.orbitWarp += cx * 120 * motion + head * 42;
    settings.charBaselineDrift += cy * 80 * motion + head * 38;
    settings.graphicDrift += cx * 160 * motion + handBalance * 130;
    setAudioMax(settings, "impulseRings", 30 + motion * 84 + head * 90, 230);
    setAudioMax(settings, "electricTraces", 40 + motion * 94 + hands * 82, 240);
  } else {
    settings.graphicMode = "retro-bands";
    settings.impulseMode = settings.impulseMode === "off" ? "full" : settings.impulseMode;
    settings.electricMode = settings.electricMode === "off" ? "corona" : settings.electricMode;
    settings.wave += motion * 42 + head * 28;
    settings.depth += motion * 86 + lower * 54;
    settings.ripple += motion * 64 + head * 48;
    settings.jitter += motion * 12 + hands * 10;
    settings.graphicDrift += handBalance * 80;
    setAudioMax(settings, "impulseField", 48 + motion * 110 + head * 70, 240);
    setAudioMax(settings, "impulseDebris", 24 + (motion * 92 + hands * 82) * sparks, 240);
    setAudioMax(settings, "electricNeon", 28 + motion * 72 + head * 70, 220);
  }
}

const READABLE_BLAST_TEXT_KEYS = [
  "wave",
  "twist",
  "shear",
  "pinch",
  "jitter",
  "trail",
  "depth",
  "arc",
  "bulge",
  "perspective",
  "slice",
  "spin",
  "ripple",
  "blockShift",
  "fisheye",
  "vectorPull",
  "orbitWarp",
  "tunnelWarp",
  "fanWarp",
  "threeDepth",
  "threeBend",
  "threeSkew",
  "threeRotateX",
  "threeRotateY",
  "threeRotateZ",
  "threeExtrude",
  "threeRelief",
];

function scaleAudioLetterDeltas(deltas, factor) {
  if (!Array.isArray(deltas) || factor >= 0.995) return deltas;
  return deltas.map((delta) => {
    const next = { ...delta };
    ["x", "y", "scale", "rotate", "wave", "twist", "pinch"].forEach((key) => {
      next[key] = (Number(next[key]) || 0) * factor;
    });
    if (delta.points) {
      next.points = {};
      Object.entries(delta.points).forEach(([key, point]) => {
        next.points[key] = {
          x: (Number(point.x) || 0) * factor,
          y: (Number(point.y) || 0) * factor,
        };
      });
    }
    return next;
  });
}

function applyReadableGraphicBlast(settings, base, bands) {
  if (!settings.readableBlast) return;
  const lock = clamp01(settings.readableTextLock / 100);
  const textFactor = Math.max(0.03, 1 - lock);
  READABLE_BLAST_TEXT_KEYS.forEach((key) => {
    if (typeof settings[key] === "number" && typeof base[key] === "number") {
      settings[key] = lerpValue(settings[key], base[key], lock);
    }
  });

  settings.motionJitter = (settings.motionJitter || 0) * textFactor;
  settings.motionCellJitter = (settings.motionCellJitter || 0) * textFactor;
  settings.audioShock = (settings.audioShock || 0) * textFactor;
  settings.audioCellAmountLive = (settings.audioCellAmountLive || 0) * textFactor;
  settings.audioLetterDeltas = scaleAudioLetterDeltas(settings.audioLetterDeltas, textFactor);
  settings.inlineCut *= textFactor;
  settings.holePunch *= textFactor;
  settings.roughen *= Math.max(0.18, textFactor);
  settings.pixelate = Math.max(1, Math.round(lerpValue(settings.pixelate, 1, lock)));
  settings.strokeBreak *= textFactor;
  settings.dotDropout *= textFactor;
  settings.dotJitter *= Math.max(0.2, textFactor);
  settings.lettersOnly = false;

  const mode = settings.readableBlastMode || "storm";
  const amount = clamp01(settings.readableBlastAmount / 100);
  const density = clamp01(settings.readableBlastDensity / 100);
  const audioDrive = Math.max(0, settings.readableBlastAudio / 100);
  const beat = Math.max(
    bands?.kick || 0,
    bands?.onset || 0,
    (bands?.drop || 0) * 1.08,
    (bands?.bass || 0) * 0.64,
  );
  const treble = Math.max(bands?.hat || 0, bands?.treble || 0);
  const pulse = settings.motionActive ? (settings.motionPulse || 0) : 0;
  const power = amount * (1 + beat * audioDrive * 1.55 + pulse * 0.28);
  const hot = Math.min(2.4, power);
  const dense = Math.min(2.2, density * (0.72 + hot * 0.55));

  const maxSet = (key, value, limit = 180) => {
    settings[key] = Math.min(limit, Math.max(settings[key] || 0, value));
  };

  settings.impulseReadability = Math.max(settings.impulseReadability || 0, 86 + lock * 12);
  settings.edgeImpulse = Math.min(170, Math.max(settings.edgeImpulse || 0, 34 + hot * 38 + treble * 34));
  settings.edgeBreak = Math.min(120, Math.max(settings.edgeBreak || 0, 14 + treble * 38));
  settings.glow = Math.min(130, Math.max(settings.glow || 0, hot * 24));
  settings.overlayDensity = Math.min(140, Math.max(settings.overlayDensity || 0, 22 + dense * 64));
  settings.lineWork = Math.min(150, Math.max(settings.lineWork || 0, 28 + dense * 72));
  settings.techBoxes = settings.techBoxes || dense > 0.65;
  settings.codeLines = settings.codeLines || dense > 0.75 || mode === "scanner";
  settings.registrationMarks = settings.registrationMarks || dense > 0.95;

  if (mode === "field") {
    settings.impulseMode = "field";
    settings.electricMode = settings.electricMode === "off" ? "corona" : settings.electricMode;
    maxSet("impulseField", 58 + hot * 56, 160);
    maxSet("impulseTopo", 30 + dense * 42, 130);
    maxSet("impulseRings", 24 + hot * 36, 130);
    maxSet("impulseTicks", 24 + dense * 44, 130);
    maxSet("electricStatic", 42 + hot * 42, 140);
    maxSet("electricVoltage", 38 + hot * 36, 150);
    maxSet("electricCurrent", 32 + hot * 34, 150);
  } else if (mode === "circuit") {
    settings.impulseMode = "contour";
    settings.electricMode = "pcb";
    settings.techBoxes = true;
    settings.codeLines = true;
    maxSet("impulseField", 44 + hot * 42, 150);
    maxSet("impulseTopo", 70 + dense * 45, 150);
    maxSet("impulseTicks", 54 + dense * 52, 150);
    maxSet("electricTraces", 76 + dense * 48, 160);
    maxSet("electricCurrent", 52 + hot * 38, 150);
    maxSet("electricVoltage", 44 + hot * 34, 150);
  } else if (mode === "sparks") {
    settings.impulseMode = "spark";
    settings.electricMode = "short";
    maxSet("impulseSparks", 72 + hot * 52 + treble * 36, 170);
    maxSet("impulseDebris", 52 + hot * 46, 160);
    maxSet("impulseRays", 54 + hot * 44, 160);
    maxSet("electricVoltage", 88 + hot * 34, 170);
    maxSet("electricArcs", 6 + hot * 5, 18);
    maxSet("electricOverload", 48 + hot * 42, 150);
  } else if (mode === "scanner") {
    settings.impulseMode = "mono";
    settings.electricMode = "scope";
    settings.browserStrip = true;
    settings.codeLines = true;
    maxSet("impulseBit", 76 + hot * 42, 150);
    maxSet("impulseBoot", 38 + beat * audioDrive * 58, 140);
    maxSet("impulseTicks", 72 + dense * 42, 150);
    maxSet("electricCurrent", 42 + hot * 42, 150);
    maxSet("electricStatic", 34 + treble * 58, 140);
    settings.motionScanOffset = (settings.motionScanOffset || 0) + (settings.motionPhase || 0) * 0.7;
  } else {
    settings.impulseMode = "full";
    settings.electricMode = settings.electricMode === "off" ? "full" : settings.electricMode;
    settings.techBoxes = true;
    settings.codeLines = true;
    maxSet("impulseField", 72 + hot * 52, 170);
    maxSet("impulseTopo", 54 + dense * 48, 150);
    maxSet("impulseBit", 44 + hot * 36, 140);
    maxSet("impulseSparks", 58 + hot * 50 + treble * 32, 170);
    maxSet("impulseDebris", 46 + hot * 42, 150);
    maxSet("impulseRays", 46 + hot * 42, 150);
    maxSet("impulseRings", 28 + hot * 34, 130);
    maxSet("impulseTicks", 58 + dense * 46, 150);
    maxSet("electricVoltage", 68 + hot * 42, 170);
    maxSet("electricCurrent", 56 + hot * 38, 160);
    maxSet("electricStatic", 38 + treble * 62, 150);
    maxSet("electricArcs", 5 + hot * 4, 18);
    maxSet("electricTraces", 54 + dense * 46, 150);
    maxSet("electricNeon", 38 + hot * 36, 150);
    maxSet("electricOverload", 34 + hot * 40, 150);
  }
}

function activeSettings(time = state.motion.time) {
  const base = baseSettings();
  const reactiveLive = controls.audioReactiveToggle && controls.audioReactiveToggle.checked && audioEngine.state.hasTrack;
  let liveAudioBands = null;
  let mappingKey = controls.audioMapping ? controls.audioMapping.value : "fullband";
  let audioIntensity = controls.audioIntensity ? Number(controls.audioIntensity.value) / 100 : 1;

  if (reactiveLive) {
    audioEngine.setEnvelopeRelease(Number(controls.audioBeatRelease?.value || 100) / 100);
    audioEngine.setOnsetSensitivity(Number(controls.audioBeatSensitivity?.value || 140) / 100);
    liveAudioBands = audioEngine.getBands();
    lastAudioBands = liveAudioBands;
  }

  // Profile-morph: only override the blend slider with an audio-driven value
  // when audio reactive AND a track is actually playing AND mapping is set
  // to "profilemorph". Otherwise leave the slider alone so the user can
  // morph manually with Pair both + Blend slider / Auto-cycle.
  if (
    !isExporting
    && controls.audioReactiveToggle
    && controls.audioReactiveToggle.checked
    && audioEngine.state.hasTrack
    && audioEngine.state.playing
    && controls.audioMapping
    && controls.audioMapping.value === "profilemorph"
    && state.keyframes.a
    && state.keyframes.b
  ) {
    const bands = liveAudioBands || audioEngine.getBands();
    lastAudioBands = bands;
    const driver = clamp01(bands.centroid * 0.55 + bands.drop * 0.9 + bands.bass * 0.35);
    base.keyframeEnabled = true;
    base.keyframeBlend = driver;
  }

  const settings = applyKeyframeSettings(base, time);
  if (liveAudioBands) applyAudioBpmLock(settings, liveAudioBands);
  applyMotionSettings(settings, time);

  // Audio-reactive modulation: applied after motion so that mapping deltas
  // ride on top of the motion preset. Only when track is loaded, toggle is on
  // and we're not exporting (export should be deterministic).
  if (
    !isExporting
    && controls.audioReactiveToggle
    && controls.audioReactiveToggle.checked
    && audioEngine.state.hasTrack
  ) {
    const bands = liveAudioBands || audioEngine.getBands();
    lastAudioBands = bands;
    if (audioIntensity > 0) {
      const scaled = scaledAudioBands(bands, audioIntensity);
      applyAudioModulation(settings, scaled, mappingKey);
      assignAudioDeformState(settings, scaled, mappingKey, audioIntensity);
      applyAudioReactorMode(settings, base, scaled);
      applyAudioChoreography(settings, base, scaled);
    }
  }
  applyCameraReactor(settings, base);
  applyReadableGraphicBlast(settings, base, liveAudioBands || lastAudioBands);
  applyAutoPreviewBudget(settings);

  // Quantize whenever modulation is live (motion OR audio reactive) so
  // neighbouring frames share the same tintCache keys — otherwise composite
  // text gets rebuilt every frame and produces visible stutter.
  const reactivePlaying = controls.audioReactiveToggle && controls.audioReactiveToggle.checked && audioEngine.state.hasTrack && audioEngine.state.playing;
  const cameraReactivePlaying = (controls.cameraReactiveToggle?.checked || controls.cameraStageToggle?.checked) && cameraStream && cameraMotion.active;
  if ((state.motion.playing || reactivePlaying || cameraReactivePlaying) && settings.motionQuality !== "full" && !isExporting) {
    quantizeMotionSettings(settings);
  }
  return settings;
}

function applyAutoPreviewBudget(settings) {
  if (!settings.motionAutoQuality || isExporting) return;
  const reactivePlaying = controls.audioReactiveToggle && controls.audioReactiveToggle.checked && audioEngine.state.hasTrack && audioEngine.state.playing;
  const cameraReactivePlaying = (controls.cameraReactiveToggle?.checked || controls.cameraStageToggle?.checked) && cameraStream && cameraMotion.active;
  const live = state.motion.playing || reactivePlaying || cameraReactivePlaying;
  if (!live) return;

  if (lastRenderCost > 52) {
    settings.motionQuality = "performance";
    settings.motionEcho = Math.min(settings.motionEcho || 0, 1);
    settings.motionBlur = Math.min(settings.motionBlur || 0, 3);
    settings.glow = Math.min(settings.glow || 0, 20);
    settings.graphicDensity = Math.min(settings.graphicDensity || 0, 48);
    settings.lineWork = Math.min(settings.lineWork || 0, 52);
    settings.overlayDensity = Math.min(settings.overlayDensity || 0, 46);
    settings.graphicGlow = Math.min(settings.graphicGlow || 0, 18);
    settings.graphicLength = Math.min(settings.graphicLength || 0, 96);
    settings.graphicSpread = Math.min(settings.graphicSpread || 0, 86);
    settings.impulseDebris = Math.min(settings.impulseDebris || 0, 72);
    settings.impulseRays = Math.min(settings.impulseRays || 0, 68);
    settings.electricTraces = Math.min(settings.electricTraces || 0, 74);
    return;
  }

  if (lastRenderCost > 34 && settings.motionQuality === "full") {
    settings.motionQuality = "balanced";
    settings.motionEcho = Math.min(settings.motionEcho || 0, 2);
    settings.graphicDensity = Math.min(settings.graphicDensity || 0, 82);
    settings.overlayDensity = Math.min(settings.overlayDensity || 0, 76);
    settings.graphicGlow = Math.min(settings.graphicGlow || 0, 28);
  }
}

function audioOverlayColor(settings) {
  return settings.graphicColor || settings.strokeColor || settings.fillColor || "#f2f2ec";
}

function drawAudioMeterOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const size = Math.max(0.2, Number(settings.audioMeterOverlaySize || 92) / 100);
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [bands.bass, bands.kick, bands.mid, bands.snare, bands.treble, bands.hat, bands.hit, bands.drop];
  const x = Math.round(width * 0.07);
  const y = Math.round(height * 0.12);
  const trackW = Math.round(Math.min(width * 0.46, 330 * size));
  const gap = Math.max(5, Math.round(8 * size));
  const barH = Math.max(2, Math.round(3 * size));
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, Math.round(1.2 * size));
  multi.forEach((value, index) => {
    const yy = y + index * gap;
    const v = clamp01(value || 0);
    const filled = Math.max(4, Math.round(trackW * (0.08 + v * 0.92)));
    ctx.globalAlpha = 0.18;
    ctx.fillRect(x, yy, trackW, 1);
    ctx.globalAlpha = 0.72;
    ctx.fillRect(x, yy - Math.floor(barH / 2), filled, barH);
    if (v > 0.52) {
      ctx.globalAlpha = 0.5;
      for (let p = 0; p < Math.floor(v * 10); p += 1) {
        const px = x + filled + p * Math.max(3, Math.round(5 * size));
        if (px < x + trackW + 80 * size) ctx.fillRect(px, yy - 1, 2, 2);
      }
    }
  });
  ctx.globalAlpha = 0.5 + clamp01(bands.hit || 0) * 0.4;
  drawSteppedTrace(ctx, x, y + gap * 9.5, x + trackW, y + gap * 9.5 + (bands.bass - bands.treble) * 42 * size, 14, 18 * size * (bands.mid + 0.2), 1200 + Math.round((settings.motionTime || 0) * 30));
  ctx.restore();
}

function drawAudioScopeOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const centerY = height * (0.46 + ((bands.bass || 0) - (bands.treble || 0)) * 0.08);
  const startX = width * 0.14;
  const endX = width * 0.86;
  const rows = settings.audioOverlayMode === "contourscope" ? 4 : 2;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let row = 0; row < rows; row += 1) {
    const y = centerY + (row - (rows - 1) / 2) * 22;
    const amp = (18 + row * 8) * amount * (0.35 + (bands.mid || 0) + (bands.hit || 0) * 0.7);
    let lastY = y;
    ctx.globalAlpha = 0.32 + row * 0.12;
    ctx.lineWidth = row === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(startX, y);
    const steps = 26;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const band = bands.multi?.[i % 8] ?? bands.mid;
      const x = lerpValue(startX, endX, t);
      const stepY = y + (band - 0.35) * amp + (smoothNoise(i * 7.7 + row * 13 + (settings.motionTime || 0) * 1.5) - 0.5) * amp * 0.5;
      const prevX = lerpValue(startX, endX, (i - 0.5) / steps);
      ctx.lineTo(prevX, lastY);
      ctx.lineTo(prevX, stepY);
      ctx.lineTo(x, stepY);
      lastY = stepY;
    }
    ctx.stroke();
  }
  const nodes = Math.floor(5 + ((bands.hit || 0) + (bands.treble || 0)) * 12);
  ctx.globalAlpha = 0.58;
  for (let i = 0; i < nodes; i += 1) {
    const t = (i + 0.5) / Math.max(1, nodes);
    const band = bands.multi?.[i % 8] ?? bands.level;
    drawRetroPixel(ctx, lerpValue(startX, endX, t), centerY + (band - 0.45) * 86 * amount, 2 + band * 5, color, 0.58);
  }
  ctx.restore();
}

function drawAudioTransientOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.4, Number(settings.audioModeAmount || 100) / 100);
  const hits = [
    { value: bands.kick, x: width * 0.22, y: height * 0.58, seed: 18, radius: 38, kind: "kick" },
    { value: bands.snare, x: width * 0.54, y: height * 0.38, seed: 47, radius: 28, kind: "snare" },
    { value: bands.hat, x: width * 0.78, y: height * 0.52, seed: 92, radius: 22, kind: "hat" },
    { value: bands.drop, x: width * 0.5, y: height * 0.5, seed: 140, radius: 58, kind: "drop" },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  hits.forEach((hit, index) => {
    const value = clamp01((hit.value || 0) * amount);
    if (value < 0.08) return;
    ctx.globalAlpha = Math.min(0.92, 0.18 + value * 0.78);
    if (hit.kind === "snare") {
      ctx.lineWidth = 1 + value * 4;
      drawBrokenLine(ctx, hit.x - 82 * value, hit.y, hit.x + 104 * value, hit.y + 18 * (value - 0.5), 6 + Math.floor(value * 10), 22 * value);
      return;
    }
    if (hit.kind === "hat") {
      for (let i = 0; i < 20 * value; i += 1) {
        const n = smoothNoise(hit.seed + i * 8.31);
        const a = smoothNoise(hit.seed + i * 3.7) * Math.PI * 2;
        const r = hit.radius * value * (0.4 + n * 1.8);
        drawRetroPixel(ctx, hit.x + Math.cos(a) * r, hit.y + Math.sin(a) * r, 1 + value * 3, color, 0.42 + value * 0.42);
      }
      return;
    }
    drawRetroStar(ctx, hit.x, hit.y, hit.radius * (0.35 + value), color, hit.seed + index * 17 + Math.round((settings.motionTime || 0) * 24), 0.3 + value * 0.65);
  });
  ctx.restore();
}

function drawAudioSectionOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const section = settings.audioSection || lastAudioSection || "idle";
  const order = ["intro", "groove", "peak", "drop", "break", "outro"];
  const active = Math.max(0, order.indexOf(section));
  const x = width * 0.68;
  const y = height * 0.14;
  const w = Math.min(width * 0.23, 230);
  const h = 9;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  for (let i = 0; i < order.length; i += 1) {
    const xx = x + (w / order.length) * i;
    ctx.globalAlpha = i === active ? 0.82 : 0.2;
    ctx.fillRect(Math.round(xx), Math.round(y), Math.max(3, Math.round(w / order.length - 6)), h);
    if (i === active) {
      ctx.globalAlpha = 0.55 + clamp01(bands.hit || bands.drop || 0) * 0.35;
      ctx.fillRect(Math.round(xx), Math.round(y + h + 4), Math.max(8, Math.round((w / order.length - 6) * (0.25 + (bands.level || 0) * 0.75))), 2);
    }
  }
  ctx.restore();
}

function drawAudioBeatGridOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const phase = settings.audioGridPhase ?? settings.audioBeatPhase ?? 0;
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [bands.bass, bands.kick, bands.mid, bands.snare, bands.treble, bands.hat, bands.hit, bands.drop];
  const beat = clamp01(Math.max(bands.kick || 0, bands.snare || 0, bands.hit || 0, (bands.drop || 0) * 1.2));
  const rows = 8;
  const cols = 18;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let row = 0; row < rows; row += 1) {
    const value = clamp01(multi[row % multi.length] || 0);
    const y = height * (0.16 + row * 0.085);
    const laneKick = row % 3 === 0 ? beat * 18 : 0;
    ctx.globalAlpha = 0.1 + value * 0.42;
    for (let col = 0; col < cols; col += 1) {
      const gate = 0.28 + value * 0.46 + beat * 0.08;
      if (smoothNoise(row * 31 + col * 7 + Math.round(phase * 12)) > gate) continue;
      const x = width * (0.08 + (col / cols) * 0.84);
      const w = Math.max(2, 3 + value * 12 * amount + laneKick);
      const h = Math.max(1, 2 + value * 5 + beat * 2);
      const offsetY = (smoothNoise(col * 8.4 + row * 3.1 + phase * 6) - 0.5) * 18 * value * amount;
      ctx.fillRect(Math.round(x), Math.round(y + offsetY), Math.round(w), Math.round(h));
    }
    if (value > 0.18 || row % 2 === 0) {
      ctx.globalAlpha = 0.16 + value * 0.38;
      ctx.lineWidth = 1 + value * 2.2;
      drawSteppedTrace(
        ctx,
        width * 0.08,
        y + laneKick * 0.3,
        width * 0.92,
        y + (value - 0.45) * 44 * amount,
        7 + row * 2,
        12 + value * 34 * amount,
        700 + row * 41 + Math.round(phase * 40),
      );
    }
  }
  ctx.globalAlpha = 0.24 + beat * 0.45;
  ctx.lineWidth = 1 + beat * 3;
  for (let i = 0; i < Math.round(2 + beat * 5); i += 1) {
    const x = width * (0.12 + smoothNoise(90 + i * 8 + phase * 4) * 0.76);
    const top = height * (0.16 + smoothNoise(140 + i) * 0.18);
    const bottom = height * (0.72 + smoothNoise(190 + i) * 0.14);
    drawBrokenLine(ctx, x, top, x + (smoothNoise(i * 5.7) - 0.5) * 52, bottom, 5 + i, 18 + beat * 35);
  }
  ctx.restore();
}

function drawAudioSpectrumRiverOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [bands.bass, bands.bass, bands.mid, bands.mid, bands.treble, bands.treble, bands.hat, bands.hit];
  const time = settings.motionTime || 0;
  const centerY = height * (0.5 + ((bands.bass || 0) - (bands.treble || 0)) * 0.06);
  const riverW = width * 0.82;
  const left = width * 0.09;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  multi.forEach((raw, index) => {
    const value = clamp01(raw || 0);
    const lane = index - (multi.length - 1) / 2;
    const y = centerY + lane * (12 + amount * 7) + (smoothNoise(index * 18 + Math.floor(time * 6)) - 0.5) * value * 28;
    const lift = (value - 0.35) * (46 + index * 5) * amount;
    ctx.globalAlpha = 0.12 + value * 0.5;
    ctx.lineWidth = Math.max(1, 0.8 + value * 3.5);
    drawSteppedTrace(
      ctx,
      left,
      y,
      left + riverW,
      y - lift,
      12 + index * 2,
      18 + value * 42 * amount,
      1200 + index * 53 + Math.round(time * 10),
    );
    if (value > 0.2) {
      const nodes = Math.round(2 + value * 10);
      ctx.globalAlpha = 0.18 + value * 0.44;
      for (let n = 0; n < nodes; n += 1) {
        const t = (n + smoothNoise(index * 20 + n * 4 + time)) / Math.max(1, nodes);
        const x = left + riverW * t;
        const packetY = y - lift * t + (smoothNoise(n * 7.1 + index) - 0.5) * 16 * amount;
        drawRetroPixel(ctx, x, packetY, 1.5 + value * 5.5, color, 0.22 + value * 0.5);
      }
    }
  });
  ctx.restore();
}

function drawAudioDropBurstOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.4, Number(settings.audioModeAmount || 100) / 100);
  const burst = clamp01(settings.audioDropBurst || Math.max(bands.drop || 0, bands.kick || 0, bands.hit || 0) * amount);
  if (burst < 0.04) return;
  const centers = [
    { x: width * 0.3, y: height * 0.57, weight: bands.kick || 0, seed: 211 },
    { x: width * 0.53, y: height * 0.43, weight: Math.max(bands.drop || 0, bands.hit || 0), seed: 277 },
    { x: width * 0.75, y: height * 0.52, weight: bands.snare || 0, seed: 331 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  centers.forEach((center, index) => {
    const value = clamp01((center.weight || burst) * (0.7 + burst * 0.7));
    if (value < 0.03) return;
    ctx.globalAlpha = 0.18 + value * 0.62;
    drawRetroStar(ctx, center.x, center.y, 24 + value * 74, color, center.seed + Math.round((settings.motionTime || 0) * 18), 0.18 + value * 0.72);
    const rays = Math.round(5 + value * 13);
    ctx.lineWidth = Math.max(1, 1 + value * 3.4);
    for (let i = 0; i < rays; i += 1) {
      const angle = (i / rays) * Math.PI * 2 + smoothNoise(center.seed + i * 3) * 0.22;
      const len = (42 + smoothNoise(center.seed + i * 11) * 128) * value * amount;
      const x2 = center.x + Math.cos(angle) * len;
      const y2 = center.y + Math.sin(angle) * len * 0.55;
      drawBrokenLine(ctx, center.x, center.y, x2, y2, 2 + (i % 4), 12 + value * 26);
    }
    ctx.globalAlpha = 0.14 + value * 0.32;
    for (let p = 0; p < Math.round(8 + value * 26); p += 1) {
      const angle = smoothNoise(center.seed + p * 5.5) * Math.PI * 2;
      const radius = (20 + smoothNoise(center.seed + p * 9.1) * 145) * value * amount;
      drawRetroPixel(ctx, center.x + Math.cos(angle) * radius, center.y + Math.sin(angle) * radius * 0.62, 1 + value * 5, color, 0.18 + value * 0.42);
    }
  });
  ctx.restore();
}

function drawAudioStereoFieldOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const stereo = clamp01(settings.audioStereoWidth || bands.stereo || 0);
  const bright = clamp01(bands.centroid || bands.treble || 0);
  const centerY = height * 0.5;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  const lanes = 5;
  for (let side = -1; side <= 1; side += 2) {
    const baseX = side < 0 ? width * 0.17 : width * 0.83;
    for (let lane = 0; lane < lanes; lane += 1) {
      const t = lanes <= 1 ? 0.5 : lane / (lanes - 1);
      const value = clamp01((stereo * 0.75 + bright * 0.35 + (bands.multi?.[lane + (side > 0 ? 3 : 0)] || 0) * 0.35));
      const y = centerY + (t - 0.5) * height * (0.42 + stereo * 0.16);
      const reach = width * (0.18 + stereo * 0.18 + value * 0.08) * side;
      ctx.globalAlpha = 0.1 + value * 0.44;
      ctx.lineWidth = Math.max(1, 1 + value * 2.8);
      drawSteppedTrace(
        ctx,
        baseX,
        y,
        baseX - reach,
        y + (smoothNoise(lane * 12 + side * 40 + (settings.motionTime || 0)) - 0.5) * 90 * value * amount,
        6 + lane * 3,
        14 + value * 36,
        1800 + lane * 27 + side * 80,
      );
      if (value > 0.22) {
        drawRetroPixel(ctx, baseX - reach, y, 2 + value * 7, color, 0.24 + value * 0.5);
      }
    }
  }
  if (stereo > 0.08 || bright > 0.18) {
    ctx.globalAlpha = 0.14 + Math.max(stereo, bright) * 0.36;
    ctx.lineWidth = 1 + stereo * 3;
    drawBrokenLine(ctx, width * 0.22, centerY, width * 0.78, centerY + (bright - 0.45) * 64 * amount, 11, 22 + stereo * 34);
  }
  ctx.restore();
}

function drawAudioSubTunnelOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const sub = clamp01(settings.audioTunnelPower || Math.max(bands.bass || 0, bands.kick || 0, bands.drop || 0) * amount);
  const cx = width * (0.5 + (smoothNoise(22 + (settings.motionTime || 0) * 0.7) - 0.5) * 0.04);
  const cy = height * (0.5 + ((bands.bass || 0) - (bands.treble || 0)) * 0.05);
  const rings = Math.round(5 + sub * 9);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let i = 0; i < rings; i += 1) {
    const t = (i + 1) / rings;
    const rw = width * (0.08 + t * (0.56 + sub * 0.18));
    const rh = height * (0.04 + t * (0.34 + sub * 0.16));
    const wobble = (smoothNoise(i * 9.1 + (settings.motionTime || 0) * 2) - 0.5) * 26 * sub;
    ctx.globalAlpha = 0.08 + sub * 0.34 * (1 - t * 0.45);
    ctx.lineWidth = Math.max(1, 1 + sub * 3 * (1 - t * 0.35));
    ctx.strokeRect(Math.round(cx - rw / 2 + wobble), Math.round(cy - rh / 2 - wobble * 0.35), Math.round(rw), Math.round(rh));
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.14 + sub * 0.32;
      drawSteppedTrace(ctx, cx - rw * 0.48, cy + rh * 0.5, cx + rw * 0.48, cy - rh * 0.5, 8 + i, 16 + sub * 34, 2200 + i * 17);
    }
  }
  ctx.globalAlpha = 0.18 + sub * 0.5;
  for (let p = 0; p < Math.round(6 + sub * 22); p += 1) {
    const angle = smoothNoise(300 + p * 4.3) * Math.PI * 2;
    const radius = (0.08 + smoothNoise(330 + p * 7.9) * 0.36) * Math.min(width, height) * (0.6 + sub * 0.7);
    drawRetroPixel(ctx, cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 0.58, 2 + sub * 7, color, 0.16 + sub * 0.48);
  }
  ctx.restore();
}

function drawAudioScanPrintOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const phase = settings.audioScanPhase ?? settings.audioBeatPhase ?? 0;
  const scan = clamp01((bands.mid || 0) * 0.7 + (bands.snare || 0) * 0.55 + (bands.hat || 0) * 0.35);
  const y = height * (0.12 + ((phase + scan * 0.18) % 1) * 0.76);
  const rows = 5;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let row = 0; row < rows; row += 1) {
    const yy = y + (row - Math.floor(rows / 2)) * (5 + scan * 10);
    ctx.globalAlpha = row === 2 ? 0.24 + scan * 0.54 : 0.08 + scan * 0.2;
    ctx.fillRect(Math.round(width * 0.08), Math.round(yy), Math.round(width * 0.84), Math.max(1, Math.round(1 + scan * 4)));
  }
  const columns = 32;
  for (let i = 0; i < columns; i += 1) {
    const band = bands.multi?.[i % 8] ?? scan;
    if (smoothNoise(i * 11 + Math.round(phase * 16)) > 0.42 + band * 0.28) continue;
    const x = width * (0.08 + i / columns * 0.84);
    const h = (12 + band * 90 * amount) * (i % 3 === 0 ? 1.35 : 0.75);
    ctx.globalAlpha = 0.12 + band * 0.5;
    ctx.fillRect(Math.round(x), Math.round(y - h * 0.5), Math.max(2, Math.round(2 + band * 8)), Math.round(h));
  }
  ctx.globalAlpha = 0.28 + scan * 0.42;
  ctx.lineWidth = 1 + scan * 2;
  drawSteppedTrace(ctx, width * 0.12, y + 24, width * 0.88, y - 18, 22, 16 + scan * 28, 2600 + Math.round(phase * 100));
  ctx.restore();
}

function drawAudioPhaseCutOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.4, Number(settings.audioModeAmount || 100) / 100);
  const cut = clamp01((bands.snare || 0) * 0.95 + (bands.hit || 0) * 0.45 + (bands.drop || 0) * 0.38);
  const count = Math.round(3 + cut * 12);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  for (let i = 0; i < count; i += 1) {
    const x = width * (0.12 + smoothNoise(410 + i * 13) * 0.76);
    const y = height * (0.18 + smoothNoise(450 + i * 17) * 0.64);
    const len = (42 + smoothNoise(490 + i) * 150) * (0.35 + cut) * amount;
    const slope = (smoothNoise(520 + i * 5) > 0.5 ? 1 : -1) * (0.35 + cut * 0.55);
    ctx.globalAlpha = 0.12 + cut * 0.48;
    ctx.lineWidth = Math.max(1, 1 + cut * 3.2);
    drawBrokenLine(ctx, x - len * 0.5, y - len * slope * 0.24, x + len * 0.5, y + len * slope * 0.24, 3 + (i % 6), 18 + cut * 34);
    if (cut > 0.2 && i % 3 === 0) {
      ctx.globalAlpha = 0.08 + cut * 0.22;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len * 0.32, y + len * slope * 0.2);
      ctx.lineTo(x - len * 0.2, y + len * 0.18);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawAudioDustBloomOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const dust = clamp01(settings.audioNoiseBloom || Math.max(bands.hat || 0, bands.treble || 0, bands.centroid || 0) * amount);
  const count = Math.round(24 + dust * 96);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i += 1) {
    const lane = i % 5;
    const x = width * (0.08 + smoothNoise(600 + i * 4.1 + Math.floor((settings.motionTime || 0) * 10)) * 0.84);
    const y = height * (0.15 + lane * 0.16 + (smoothNoise(640 + i * 7.7) - 0.5) * 0.08);
    const band = bands.multi?.[i % 8] ?? dust;
    const size = 1 + dust * 4.5 + band * 3;
    drawRetroPixel(ctx, x, y, size, color, 0.08 + dust * 0.34 + band * 0.18);
  }
  if (dust > 0.22) {
    const stars = Math.round(1 + dust * 5);
    for (let i = 0; i < stars; i += 1) {
      drawRetroStar(
        ctx,
        width * (0.16 + smoothNoise(710 + i * 5) * 0.68),
        height * (0.18 + smoothNoise(760 + i * 9) * 0.64),
        12 + dust * 28,
        color,
        810 + i * 21,
        0.16 + dust * 0.48,
      );
    }
  }
  ctx.restore();
}

function drawAudioDrumLettersOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const hits = [
    { value: bands.kick || 0, y: height * 0.28, seed: 910, labelSize: 9 },
    { value: bands.snare || 0, y: height * 0.5, seed: 940, labelSize: 6 },
    { value: bands.hat || 0, y: height * 0.72, seed: 970, labelSize: 3 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  hits.forEach((hit, row) => {
    const value = clamp01(hit.value * amount);
    const nodes = 10 + row * 4;
    ctx.globalAlpha = 0.1 + value * 0.44;
    ctx.lineWidth = Math.max(1, 1 + value * 3);
    drawSteppedTrace(ctx, width * 0.12, hit.y, width * 0.88, hit.y + (value - 0.35) * 46, 8 + row * 6, 12 + value * 34, hit.seed);
    for (let i = 0; i < nodes; i += 1) {
      const x = width * (0.12 + i / Math.max(1, nodes - 1) * 0.76);
      const gate = smoothNoise(hit.seed + i * 8 + Math.round((settings.audioBeatPhase || 0) * 12));
      if (gate > 0.36 + value * 0.34) continue;
      drawRetroPixel(ctx, x, hit.y + (gate - 0.5) * 42 * value, hit.labelSize + value * 8, color, 0.18 + value * 0.5);
    }
  });
  ctx.restore();
}

function drawAudioQuietChargeOverlay(settings, bands, color) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.35, Number(settings.audioModeAmount || 100) / 100);
  const energy = clamp01((bands.bass || 0) * 0.36 + (bands.mid || 0) * 0.28 + (bands.treble || 0) * 0.26 + (bands.hit || 0) * 0.36);
  const quiet = clamp01(1 - energy * 1.35);
  const release = clamp01(Math.max(bands.hit || 0, (bands.drop || 0) * 1.2) * amount);
  const charge = clamp01(settings.audioQuietCharge || Math.max(quiet, release));
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  const x = width * 0.12;
  const y = height * 0.14;
  const w = Math.min(width * 0.28, 250);
  const cells = 12;
  ctx.globalAlpha = 0.12 + quiet * 0.28;
  ctx.strokeRect(Math.round(x), Math.round(y), Math.round(w), 14);
  for (let i = 0; i < cells; i += 1) {
    if (i / cells > charge) continue;
    ctx.globalAlpha = 0.18 + quiet * 0.3 + release * 0.34;
    ctx.fillRect(Math.round(x + 4 + i * ((w - 8) / cells)), Math.round(y + 4), Math.max(2, Math.round((w - 8) / cells - 3)), 6);
  }
  if (release > 0.08) {
    ctx.globalAlpha = 0.18 + release * 0.64;
    drawRetroStar(ctx, width * 0.5, height * 0.5, 34 + release * 90, color, 1200 + Math.round((settings.motionTime || 0) * 22), 0.2 + release * 0.68);
    for (let i = 0; i < Math.round(4 + release * 10); i += 1) {
      const yy = height * (0.24 + smoothNoise(1240 + i * 8) * 0.52);
      drawBrokenLine(ctx, width * 0.2, yy, width * 0.8, yy + (smoothNoise(1280 + i) - 0.5) * 86 * release, 8 + i, 18 + release * 36);
    }
  }
  ctx.restore();
}

function drawAudioBrushGeneratorOverlay(settings, bands, color) {
  if (!settings.audioBrushActive && !settings.audioBrush) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = Math.max(0.25, Number(settings.audioBrushAmount || 115) / 100);
  const power = clamp01(settings.audioBrushPower || Math.max(bands.hit || 0, bands.drop || 0, bands.mid || 0, bands.treble || 0) * amount);
  if (power < 0.025) return;
  const mode = settings.audioBrushMode || "impulse";
  const phase = settings.audioBeatPhase || 0;
  const time = settings.motionTime || 0;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";

  if (mode === "dust") {
    const count = Math.round(18 + power * 92);
    for (let i = 0; i < count; i += 1) {
      const band = bands.multi?.[i % 8] ?? power;
      const x = width * (0.08 + smoothNoise(1500 + i * 4.7 + Math.floor(time * 12)) * 0.84);
      const y = height * (0.14 + smoothNoise(1540 + i * 7.3 + Math.round(phase * 8)) * 0.72);
      drawRetroPixel(ctx, x, y, 1 + band * 4 + power * 4, color, 0.08 + power * 0.34 + band * 0.18);
    }
  } else if (mode === "stars") {
    const count = Math.round(2 + power * 9);
    for (let i = 0; i < count; i += 1) {
      const x = width * (0.12 + smoothNoise(1600 + i * 11 + phase * 4) * 0.76);
      const y = height * (0.18 + smoothNoise(1640 + i * 13 + time) * 0.64);
      drawRetroStar(ctx, x, y, 10 + power * 44 + (bands.kick || 0) * 34, color, 1700 + i * 19 + Math.round(time * 20), 0.16 + power * 0.58);
    }
  } else if (mode === "scanner") {
    const rows = Math.round(3 + power * 8);
    for (let row = 0; row < rows; row += 1) {
      const y = height * (0.18 + row / Math.max(1, rows - 1) * 0.64) + (smoothNoise(1800 + row * 9 + time) - 0.5) * 42 * power;
      ctx.globalAlpha = 0.1 + power * 0.36;
      ctx.lineWidth = Math.max(1, 1 + power * 2.8);
      drawSteppedTrace(ctx, width * 0.1, y, width * 0.9, y + (bands.mid - bands.treble) * 42 * amount, 12 + row * 2, 14 + power * 34, 1900 + row * 31 + Math.round(phase * 80));
      if (row % 2 === 0) {
        ctx.globalAlpha = 0.08 + power * 0.28;
        ctx.fillRect(Math.round(width * 0.1), Math.round(y + 5), Math.round(width * (0.24 + power * 0.46)), Math.max(1, Math.round(1 + power * 3)));
      }
    }
  } else {
    const paths = Math.round(2 + power * 6);
    for (let i = 0; i < paths; i += 1) {
      const startX = width * (0.08 + smoothNoise(2000 + i * 8) * 0.22);
      const endX = width * (0.68 + smoothNoise(2040 + i * 6) * 0.24);
      const y = height * (0.24 + smoothNoise(2080 + i * 12 + Math.floor(time * 4)) * 0.52);
      const lift = ((bands.bass || 0) - (bands.treble || 0)) * 80 * amount + (smoothNoise(2120 + i) - 0.5) * 48 * power;
      ctx.globalAlpha = 0.12 + power * 0.42;
      ctx.lineWidth = Math.max(1, 1 + power * 3.4 + (bands.kick || 0) * 2.2);
      drawSteppedTrace(ctx, startX, y, endX, y + lift, 8 + i * 3, 18 + power * 46, 2160 + i * 27 + Math.round(phase * 60));
      const packets = Math.round(2 + power * 6);
      ctx.globalAlpha = 0.16 + power * 0.38;
      for (let p = 0; p < packets; p += 1) {
        const t = (p + 0.5) / packets;
        drawRetroPixel(ctx, lerpValue(startX, endX, t), y + lift * t + (smoothNoise(i * 20 + p * 7) - 0.5) * 22, 2 + power * 7, color, 0.18 + power * 0.44);
      }
    }
  }
  ctx.restore();
}

function drawAudioReactorOverlay(settings) {
  const mode = settings.audioOverlayMode || "off";
  const roleActive = settings.audioRoleMode && settings.audioRoleMode !== "classic";
  const featureDraw = roleActive || settings.audioBrush || settings.audioBrushActive || settings.audioReadableChaos || settings.audioDropScene || settings.audioOutline;
  const shouldDraw = settings.audioMeterOverlay || featureDraw || (settings.audioReactorActive && mode !== "off");
  if (!shouldDraw) return;
  const bands = settings.audioBands || lastAudioBands;
  const color = audioOverlayColor(settings);
  if (settings.audioMeterOverlay) drawAudioMeterOverlay(settings, bands, color);
  if (!settings.audioMeterOverlay && (
    mode === "routing"
    || mode === "perletter"
    || mode === "smoothtrigger"
    || mode === "typopresets"
    || mode === "beatgrid"
    || mode === "spectrumriver"
    || mode === "callresponse"
    || mode === "stereofield"
    || mode === "subtunnel"
    || mode === "scanprint"
    || mode === "phasecut"
    || mode === "dustbloom"
    || mode === "drumletters"
    || mode === "quietcharge"
  )) {
    drawAudioMeterOverlay({ ...settings, audioMeterOverlaySize: Math.max(36, settings.audioMeterOverlaySize * 0.62) }, bands, color);
  }
  if (mode === "contourscope" || mode === "routing" || mode === "smoothtrigger" || mode === "spectrumriver") {
    drawAudioScopeOverlay(settings, bands, color);
  }
  if (mode === "impact" || mode === "transients" || mode === "typopresets") {
    drawAudioTransientOverlay(settings, bands, color);
  }
  if (mode === "sections") {
    drawAudioSectionOverlay(settings, bands, color);
    drawAudioScopeOverlay(settings, bands, color);
  }
  if (mode === "beatgrid" || mode === "callresponse") drawAudioBeatGridOverlay(settings, bands, color);
  if (mode === "spectrumriver") drawAudioSpectrumRiverOverlay(settings, bands, color);
  if (mode === "dropburst") {
    drawAudioDropBurstOverlay(settings, bands, color);
    drawAudioTransientOverlay(settings, bands, color);
  }
  if (mode === "stereofield") drawAudioStereoFieldOverlay(settings, bands, color);
  if (mode === "subtunnel") drawAudioSubTunnelOverlay(settings, bands, color);
  if (mode === "scanprint") drawAudioScanPrintOverlay(settings, bands, color);
  if (mode === "phasecut") drawAudioPhaseCutOverlay(settings, bands, color);
  if (mode === "dustbloom") drawAudioDustBloomOverlay(settings, bands, color);
  if (mode === "drumletters") drawAudioDrumLettersOverlay(settings, bands, color);
  if (mode === "quietcharge") drawAudioQuietChargeOverlay(settings, bands, color);
  if (settings.audioBrush || settings.audioBrushActive) drawAudioBrushGeneratorOverlay(settings, bands, color);
}

function snapshotControlIds() {
  return [
    "textInput",
    "fontSelect",
    ...globalRangeIds,
    "fillMode",
    "strokeMode",
    "strokeAlign",
    "textureMode",
    "filterMode",
    "dotBodyMode",
    "charMode",
    "threeMode",
    ...fxRangeIds,
    "strokeColor",
    "editionText",
    "microText",
    "graphicMode",
    "graphicBrushMode",
    "graphicDrawToggle",
    ...graphicRangeIds,
    "photoModeToggle",
    "photoFit",
    "photoBlend",
    ...photoRangeIds,
    "effectStackMode",
    "effectPostToggle",
    "layerBackgroundToggle",
    "layerPhotoToggle",
    "layerTextToggle",
    "layerGraphicsToggle",
    "layerImpulseToggle",
    "layerElectricToggle",
    "layerAudioToggle",
    ...layerRangeIds,
    "flashStyle",
    "flashPlacement",
    "flashCount",
    "flashSize",
    "flashSpread",
    "flashEntropy",
    "flashRays",
    "flashTrail",
    "graphicColor",
    ...fxToggleIds,
    "layoutMode",
    ...layoutRangeIds,
    "electricMode",
    ...electricRangeIds,
    "canvasSizeMode",
    "canvasWidth",
    "canvasHeight",
    "impulseMode",
    ...impulseRangeIds,
    ...colorIds,
    "textVisibleToggle",
    "stageGridToggle",
    "stageShardsToggle",
    "lettersOnlyToggle",
    "transparentToggle",
    "highResToggle",
    "audioMapping",
    "audioVisualMode",
    "audioIntensity",
    "audioModeAmount",
    "audioTriggerSharpness",
    "audioMeterOverlayToggle",
    "audioMeterOverlaySize",
    "audioRoleMode",
    "audioReadableChaosToggle",
    "audioReadableLock",
    "audioBrushToggle",
    "audioBrushAmount",
    "audioBrushMode",
    "audioDropSceneToggle",
    "audioDropSceneMode",
    "audioOutlineToggle",
    "audioOutlineAmount",
    "audioBeatSensitivity",
    "audioBeatDepth",
    "audioBeatRelease",
    "audioCellAmount",
    "audioContourAmount",
    "audioBpmLockToggle",
    "audioBeatDivision",
    "readableBlastToggle",
    "readableBlastMode",
    "readableTextLock",
    "readableBlastAmount",
    "readableBlastAudio",
    "readableBlastDensity",
    "motionSmoothToggle",
    "motionAutoQualityToggle",
    "cameraReactiveToggle",
    "cameraPreviewToggle",
    "cameraStageToggle",
    "cameraReactionMode",
    "cameraVideoStyle",
    "cameraHandMode",
    "cameraVideoPlacement",
    "motionQuality",
    ...motionRangeIds,
  ];
}

function captureDesignSnapshot() {
  const values = {};
  snapshotControlIds().forEach((id) => {
    const control = controls[id];
    if (!control) return;
    values[id] = control.type === "checkbox" ? control.checked : control.value;
  });

  return {
    controls: values,
    blockMode: state.blockMode,
    blockText: state.blockText,
    handles: state.handles.map((point) => ({ ...point })),
    letterEdits: structuredClone(state.letterEdits),
    cellEdits: structuredClone(state.cellEdits),
    brushStrokes: structuredClone(state.brushStrokes),
    graphicStrokes: structuredClone(state.graphicStrokes),
    photo: structuredClone(state.photo),
    pins: structuredClone(state.pins),
    motionPreset: state.motion.preset,
    motionTime: state.motion.time,
    // toggles (mesh/ghost/trail/letters/etc) live in state, not controls;
    // include them so step-switch during morph can restore them too.
    toggles: { ...state.toggles },
  };
}

function restoreDesignSnapshot(snapshot) {
  if (!snapshot) return;
  Object.entries(snapshot.controls || {}).forEach(([id, value]) => {
    const control = controls[id];
    if (!control) return;
    if (control.type === "checkbox") control.checked = Boolean(value);
    else control.value = value;
  });
  state.handles = (snapshot.handles || defaultState.handles).map((point) => ({ ...point }));
  if (snapshot.blockMode !== undefined) state.blockMode = Boolean(snapshot.blockMode);
  if (snapshot.blockText !== undefined) state.blockText = snapshot.blockText;
  state.letterEdits = structuredClone(snapshot.letterEdits || {});
  state.cellEdits = structuredClone(snapshot.cellEdits || {});
  state.brushStrokes = structuredClone(snapshot.brushStrokes || []);
  state.graphicStrokes = structuredClone(snapshot.graphicStrokes || []);
  state.photo = structuredClone(snapshot.photo || state.photo || defaultState.photo);
  state.pins = structuredClone(snapshot.pins || []);
  if (snapshot.motionPreset) state.motion.preset = snapshot.motionPreset;
  if (Number.isFinite(Number(snapshot.motionTime))) state.motion.time = Number(snapshot.motionTime);
  syncToggleButtons();
  syncLetterStrip(true);
  syncLetterControls();
  syncCellControls();
  syncMotionButtons();
  updateOutputs();
  baseTextSignature = "";
  tintCache.clear();
  resizeCanvas();
}

function keyframeTransitionProgress(raw, ease, mode) {
  const base = easeKeyframe(clamp01(raw), ease);
  if (mode === "strobe") return clamp01(Math.round(base * 7) / 7);
  if (mode === "glitch") {
    const stepped = Math.round(base * 11) / 11;
    const noise = (smoothNoise(base * 43.7 + 14.2) - 0.5) * 0.12;
    return clamp01(lerpValue(base, stepped + noise, 0.58));
  }
  if (mode === "pulse") return clamp01(base + Math.sin(base * Math.PI) * 0.035);
  return base;
}

function keyframeLayerProgress(raw, ease, mode, offset) {
  const spread = mode === "cascade" ? offset : offset * 0.42;
  return keyframeTransitionProgress(clamp01(raw + spread), ease, mode);
}

function applyKeyframeTransitionEnergy(settings, t, mode) {
  const pulse = Math.sin(clamp01(t) * Math.PI) * Math.max(0, Number(settings.keyframeImpact || 0) / 100);
  if (pulse <= 0.005) return;
  settings.transitionActive = true;
  settings.transitionMode = mode || "blend";
  settings.transitionT = t;
  settings.transitionPulse = pulse;
  settings.edgeImpulse += pulse * 46;
  settings.glow += pulse * 18;
  settings.lineWork += pulse * 32;

  if (mode === "wipe") {
    settings.overlayDensity += pulse * 58;
    settings.lineWork += pulse * 74;
    settings.graphicDensity += pulse * 42;
    settings.transitionWipe = t;
  } else if (mode === "pulse") {
    settings.depth += pulse * 70;
    settings.bulge += pulse * 54;
    settings.impulseRings += pulse * 76;
    settings.impulseRays += pulse * 60;
    settings.electricVoltage += pulse * 74;
  } else if (mode === "glitch") {
    settings.slice += pulse * 84;
    settings.blockShift += pulse * 82;
    settings.strokeBreak += pulse * 58;
    settings.filterFeedback += pulse * 64;
    settings.impulseDebris += pulse * 70;
  } else if (mode === "cascade") {
    settings.ripple += pulse * 50;
    settings.fanWarp += pulse * 38;
    settings.graphicDensity += pulse * 54;
    settings.electricTraces += pulse * 58;
  } else if (mode === "strobe") {
    settings.filterContrast += pulse * 70;
    settings.impulseBit += pulse * 72;
    settings.motionStrobe += pulse * 80;
    settings.pixelate = Math.max(settings.pixelate || 1, 1 + Math.round(pulse * 3));
  }
}

function blendGlyphPointMaps(fromPoints = {}, toPoints = {}, t) {
  const a = normalizeGlyphPoints(fromPoints);
  const b = normalizeGlyphPoints(toPoints);
  return glyphPointIds.reduce((result, id) => {
    result[id] = {
      x: lerpValue(Number(a[id]?.x || 0), Number(b[id]?.x || 0), t),
      y: lerpValue(Number(a[id]?.y || 0), Number(b[id]?.y || 0), t),
    };
    return result;
  }, {});
}

function blendLetterEditMaps(fromEdits = {}, toEdits = {}, t) {
  const keys = new Set([...Object.keys(fromEdits || {}), ...Object.keys(toEdits || {})]);
  const result = {};
  keys.forEach((key) => {
    const a = normalizeLetterEdit(fromEdits?.[key]);
    const b = normalizeLetterEdit(toEdits?.[key]);
    const edit = {
      x: lerpValue(a.x, b.x, t),
      y: lerpValue(a.y, b.y, t),
      scale: lerpValue(a.scale, b.scale, t),
      rotate: lerpValue(a.rotate, b.rotate, t),
      wave: lerpValue(a.wave, b.wave, t),
      twist: lerpValue(a.twist, b.twist, t),
      pinch: lerpValue(a.pinch, b.pinch, t),
      points: blendGlyphPointMaps(a.points, b.points, t),
    };
    if (!isDefaultLetterEdit(edit)) result[key] = edit;
  });
  return result;
}

function blendCellEditMaps(fromEdits = {}, toEdits = {}, t) {
  const keys = new Set([...Object.keys(fromEdits || {}), ...Object.keys(toEdits || {})]);
  const result = {};
  keys.forEach((key) => {
    const a = normalizeCellEdit(fromEdits?.[key]);
    const b = normalizeCellEdit(toEdits?.[key]);
    const edit = {
      x: lerpValue(a.x, b.x, t),
      y: lerpValue(a.y, b.y, t),
      scale: lerpValue(a.scale, b.scale, t),
      twist: lerpValue(a.twist, b.twist, t),
      bulge: lerpValue(a.bulge, b.bulge, t),
    };
    if (!isDefaultCellEdit(edit)) result[key] = edit;
  });
  return result;
}

function fadeBrushStrokes(strokes = [], alpha) {
  const amount = clamp01(alpha);
  if (amount <= 0.005) return [];
  return (strokes || []).map((stroke) => ({
    ...stroke,
    strength: Math.max(0, Number(stroke.strength || 0) * amount),
  }));
}

function fadePins(pins = [], alpha) {
  const amount = clamp01(alpha);
  if (amount <= 0.005) return [];
  return (pins || []).map((pin) => ({
    ...pin,
    strength: Math.max(0, Number(pin.strength || 0) * amount),
  }));
}

function applySnapshotTogglesToSettings(settings, toggles = {}) {
  if (!toggles) return;
  if (toggles.mesh !== undefined) settings.showMesh = Boolean(toggles.mesh);
  if (toggles.letters !== undefined) settings.showLetters = Boolean(toggles.letters);
  if (toggles.meshEdit !== undefined) settings.showMeshEdit = Boolean(toggles.meshEdit);
  if (toggles.threeEdit !== undefined) settings.showThreeEdit = Boolean(toggles.threeEdit);
  if (toggles.brush !== undefined) settings.showBrush = Boolean(toggles.brush);
  if (toggles.pins !== undefined) settings.showPins = Boolean(toggles.pins);
  if (toggles.glyphPoints !== undefined) settings.showGlyphPoints = Boolean(toggles.glyphPoints);
  if (toggles.ghost !== undefined) settings.showGhost = Boolean(toggles.ghost);
  if (toggles.trail !== undefined) settings.showTrail = Boolean(toggles.trail);
}

function applySnapshotControlsToSettings(settings, snapshot) {
  if (!snapshot) return settings;
  const values = snapshot.controls || {};
  const numericIds = new Set([
    ...morphRangeIds,
    ...fontShapeRangeIds,
    ...motionRangeIds,
    "audioIntensity",
    "audioModeAmount",
    "audioTriggerSharpness",
    "audioMeterOverlaySize",
    "audioReadableLock",
    "audioBrushAmount",
    "audioOutlineAmount",
    "audioBeatSensitivity",
    "audioBeatDepth",
    "audioBeatRelease",
    "audioCellAmount",
    "audioContourAmount",
    "readableTextLock",
    "readableBlastAmount",
    "readableBlastAudio",
    "readableBlastDensity",
  ]);
  numericIds.forEach((id) => {
    if (values[id] === undefined || settings[id] === undefined) return;
    const value = Number(values[id]);
    if (Number.isFinite(value)) settings[id] = value;
  });

  const stringIds = [
    ...selectMorphIds,
    "audioMapping",
    "audioVisualMode",
    "audioRoleMode",
    "audioBrushMode",
    "audioDropSceneMode",
    "readableBlastMode",
    "cameraReactionMode",
    "cameraVideoStyle",
    "cameraHandMode",
    "cameraVideoPlacement",
    "motionQuality",
    "editionText",
    "microText",
  ];
  stringIds.forEach((id) => {
    if (values[id] !== undefined && settings[id] !== undefined) settings[id] = values[id];
  });
  colorIds.forEach((id) => {
    if (values[id]) settings[id] = values[id];
  });

  if (values.textInput !== undefined) settings.text = values.textInput || "type";
  if (snapshot.blockMode !== undefined) settings.blockMode = Boolean(snapshot.blockMode);
  if (snapshot.blockText !== undefined) settings.blockText = snapshot.blockText;
  if (values.fontSelect !== undefined) settings.fontFamily = values.fontSelect;
  if (values.graphicDrawToggle !== undefined) settings.graphicDraw = Boolean(values.graphicDrawToggle);
  if (values.photoModeToggle !== undefined) settings.photoMode = Boolean(values.photoModeToggle);
  if (values.techBoxesToggle !== undefined) settings.techBoxes = Boolean(values.techBoxesToggle);
  if (values.codeLinesToggle !== undefined) settings.codeLines = Boolean(values.codeLinesToggle);
  if (values.browserStripToggle !== undefined) settings.browserStrip = Boolean(values.browserStripToggle);
  if (values.badgesToggle !== undefined) settings.badges = Boolean(values.badgesToggle);
  if (values.registrationToggle !== undefined) settings.registrationMarks = Boolean(values.registrationToggle);
  if (values.textVisibleToggle !== undefined) settings.textVisible = Boolean(values.textVisibleToggle);
  if (values.stageGridToggle !== undefined) settings.stageGrid = Boolean(values.stageGridToggle);
  if (values.stageShardsToggle !== undefined) settings.stageShards = Boolean(values.stageShardsToggle);
  if (values.lettersOnlyToggle !== undefined) settings.lettersOnly = Boolean(values.lettersOnlyToggle);
  if (values.transparentToggle !== undefined) settings.transparent = Boolean(values.transparentToggle);
  if (values.highResToggle !== undefined) settings.highRes = Boolean(values.highResToggle);
  if (values.effectPostToggle !== undefined) settings.effectPost = Boolean(values.effectPostToggle);
  if (values.layerBackgroundToggle !== undefined) settings.layerBackgroundVisible = Boolean(values.layerBackgroundToggle);
  if (values.layerPhotoToggle !== undefined) settings.layerPhotoVisible = Boolean(values.layerPhotoToggle);
  if (values.layerTextToggle !== undefined) settings.layerTextVisible = Boolean(values.layerTextToggle);
  if (values.layerGraphicsToggle !== undefined) settings.layerGraphicsVisible = Boolean(values.layerGraphicsToggle);
  if (values.layerImpulseToggle !== undefined) settings.layerImpulseVisible = Boolean(values.layerImpulseToggle);
  if (values.layerElectricToggle !== undefined) settings.layerElectricVisible = Boolean(values.layerElectricToggle);
  if (values.layerAudioToggle !== undefined) settings.layerAudioVisible = Boolean(values.layerAudioToggle);
  if (values.audioMeterOverlayToggle !== undefined) settings.audioMeterOverlay = Boolean(values.audioMeterOverlayToggle);
  if (values.audioReadableChaosToggle !== undefined) settings.audioReadableChaos = Boolean(values.audioReadableChaosToggle);
  if (values.audioBrushToggle !== undefined) settings.audioBrush = Boolean(values.audioBrushToggle);
  if (values.audioDropSceneToggle !== undefined) settings.audioDropScene = Boolean(values.audioDropSceneToggle);
  if (values.audioOutlineToggle !== undefined) settings.audioOutline = Boolean(values.audioOutlineToggle);
  if (values.audioBpmLockToggle !== undefined) settings.audioBpmLock = Boolean(values.audioBpmLockToggle);
  if (values.readableBlastToggle !== undefined) settings.readableBlast = Boolean(values.readableBlastToggle);
  if (values.cameraReactiveToggle !== undefined) settings.cameraReactive = Boolean(values.cameraReactiveToggle);
  if (values.cameraPreviewToggle !== undefined) settings.cameraPreview = Boolean(values.cameraPreviewToggle);
  if (values.cameraStageToggle !== undefined) settings.cameraStage = Boolean(values.cameraStageToggle);
  if (values.motionSmoothToggle !== undefined) settings.motionSmooth = Boolean(values.motionSmoothToggle);
  if (values.motionAutoQualityToggle !== undefined) settings.motionAutoQuality = Boolean(values.motionAutoQualityToggle);
  if (snapshot.handles?.length === 4) {
    settings.handles = snapshot.handles.map((point) => ({ ...point }));
  }
  if (snapshot.motionPreset) settings.motionPreset = snapshot.motionPreset;
  applySnapshotTogglesToSettings(settings, snapshot.toggles);
  return settings;
}

function settingsFromSnapshot(baseSettingsObject, snapshot) {
  return applySnapshotControlsToSettings({ ...baseSettingsObject }, snapshot);
}

function applyKeyframeSettings(settings, time) {
  if (!settings.keyframeEnabled || !state.keyframes.a || !state.keyframes.b) return settings;

  // Morph blend is ALWAYS taken from the slider / auto-cycle — independent
  // of motion phase. Previously when motion played we replaced blend with
  // motion's cyclic phase, which made A↔B transition happen in lockstep
  // with motion's own wave (about once per motion duration), producing
  // a single hard "click" rather than a smooth morph.
  const raw = clamp01(settings.keyframeBlend);
  const transitionMode = settings.keyframeTransitionMode || "blend";
  const stagger = clamp01(Number(settings.keyframeStagger || 0) / 100) * 0.32;
  let t = keyframeTransitionProgress(raw, settings.keyframeEase, transitionMode);
  let textT = keyframeLayerProgress(raw, settings.keyframeEase, transitionMode, transitionMode === "cascade" ? -stagger : -stagger * 0.45);
  let fxT = keyframeLayerProgress(raw, settings.keyframeEase, transitionMode, transitionMode === "cascade" ? stagger : stagger * 0.55);
  let colorT = keyframeLayerProgress(raw, settings.keyframeEase, transitionMode, stagger * 0.25);
  let motionT = keyframeLayerProgress(raw, settings.keyframeEase, transitionMode, -stagger * 0.2);
  if (raw <= 0.001) {
    t = 0; textT = 0; fxT = 0; colorT = 0; motionT = 0;
  } else if (raw >= 0.999) {
    t = 1; textT = 1; fxT = 1; colorT = 1; motionT = 1;
  }
  const modeT = transitionMode === "wipe" ? fxT : t;
  const fromSettings = settingsFromSnapshot(settings, state.keyframes.a);
  const toSettings = settingsFromSnapshot(settings, state.keyframes.b);
  // Always interpolate full virtual states A→B. The current UI controls are
  // only the driver for blend/ease; they are not allowed to become the morph
  // source, otherwise one endpoint can swallow the other after Pair both.
  const liveIds = Array.from(new Set([...morphRangeIds, ...fontShapeRangeIds, ...motionRangeIds]));
  const fxMorphSet = new Set([...fxRangeIds, ...graphicRangeIds, ...photoRangeIds, ...layoutRangeIds, ...electricRangeIds, ...impulseRangeIds]);
  const motionMorphSet = new Set(motionRangeIds);

  liveIds.forEach((id) => {
    const a = Number(fromSettings[id]);
    const b = Number(toSettings[id]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const localT = motionMorphSet.has(id) ? motionT : fxMorphSet.has(id) ? fxT : textT;
      settings[id] = lerpValue(a, b, localT);
    }
  });
  applyKeyframeTransitionEnergy(settings, t, transitionMode);

  // Morph colors and mode strings ALWAYS, not just when motion is paused.
  // When motion plays the previous behaviour kept colors/modes locked to the
  // last-applied preset (= B), so the morph visually snapped straight to B.
  colorIds.forEach((id) => {
    if (!fromSettings[id] || !toSettings[id]) return;
    settings[id] = mixHex(fromSettings[id], toSettings[id], colorT);
  });
  // For mode strings the rendered cross-fade lives in render(), but we still
  // pick a canonical "current" mode for settings — A on the first half, B on
  // the second half — so the composite cache outside the morph window is right.
  selectMorphIds.forEach((id) => {
    if (fromSettings[id] === undefined || toSettings[id] === undefined) return;
    settings[id] = modeT < 0.5 ? fromSettings[id] : toSettings[id];
  });
  settings.fontFamily = textT < 0.5 ? fromSettings.fontFamily : toSettings.fontFamily;
  settings.text = textT < 0.5 ? fromSettings.text : toSettings.text;
  settings.blockMode = textT < 0.5 ? fromSettings.blockMode : toSettings.blockMode;
  settings.blockText = textT < 0.5 ? fromSettings.blockText : toSettings.blockText;

  if (state.keyframes.a.handles?.length === 4 && state.keyframes.b.handles?.length === 4) {
    settings.handles = state.keyframes.a.handles.map((point, index) => ({
      x: lerpValue(point.x, state.keyframes.b.handles[index].x, textT),
      y: lerpValue(point.y, state.keyframes.b.handles[index].y, textT),
    }));
  }

  if (raw <= 0.001) {
    Object.assign(settings, fromSettings);
    settings.letterEditsOverride = structuredClone(state.keyframes.a.letterEdits || {});
    settings.cellEditsOverride = structuredClone(state.keyframes.a.cellEdits || {});
    settings.brushStrokesOverride = structuredClone(state.keyframes.a.brushStrokes || []);
    settings.pinsOverride = structuredClone(state.keyframes.a.pins || []);
  } else if (raw >= 0.999) {
    Object.assign(settings, toSettings);
    settings.letterEditsOverride = structuredClone(state.keyframes.b.letterEdits || {});
    settings.cellEditsOverride = structuredClone(state.keyframes.b.cellEdits || {});
    settings.brushStrokesOverride = structuredClone(state.keyframes.b.brushStrokes || []);
    settings.pinsOverride = structuredClone(state.keyframes.b.pins || []);
  } else {
    settings.letterEditsOverride = blendLetterEditMaps(state.keyframes.a.letterEdits, state.keyframes.b.letterEdits, textT);
    settings.cellEditsOverride = blendCellEditMaps(state.keyframes.a.cellEdits, state.keyframes.b.cellEdits, fxT);
    settings.brushStrokesOverride = [
      ...fadeBrushStrokes(state.keyframes.a.brushStrokes, 1 - textT),
      ...fadeBrushStrokes(state.keyframes.b.brushStrokes, textT),
    ].slice(-520);
    settings.pinsOverride = [
      ...fadePins(state.keyframes.a.pins, 1 - textT),
      ...fadePins(state.keyframes.b.pins, textT),
    ].slice(-160);
  }

  const stepSettings = modeT < 0.5 ? fromSettings : toSettings;
  settings.techBoxes = Boolean(stepSettings.techBoxes);
  settings.codeLines = Boolean(stepSettings.codeLines);
  settings.browserStrip = Boolean(stepSettings.browserStrip);
  settings.badges = Boolean(stepSettings.badges);
  settings.registrationMarks = Boolean(stepSettings.registrationMarks);
  settings.lettersOnly = Boolean(stepSettings.lettersOnly);
  settings.transparent = Boolean(stepSettings.transparent);
  settings.highRes = Boolean(stepSettings.highRes);
  settings.effectPost = Boolean(stepSettings.effectPost);
  settings.layerBackgroundVisible = Boolean(stepSettings.layerBackgroundVisible);
  settings.layerPhotoVisible = Boolean(stepSettings.layerPhotoVisible);
  settings.layerTextVisible = Boolean(stepSettings.layerTextVisible);
  settings.layerGraphicsVisible = Boolean(stepSettings.layerGraphicsVisible);
  settings.layerImpulseVisible = Boolean(stepSettings.layerImpulseVisible);
  settings.layerElectricVisible = Boolean(stepSettings.layerElectricVisible);
  settings.layerAudioVisible = Boolean(stepSettings.layerAudioVisible);
  settings.graphicDraw = Boolean(stepSettings.graphicDraw);
  settings.photoMode = Boolean(stepSettings.photoMode);
  settings.audioMeterOverlay = Boolean(stepSettings.audioMeterOverlay);
  settings.readableBlast = Boolean(stepSettings.readableBlast);
  settings.motionSmooth = Boolean(stepSettings.motionSmooth);
  settings.motionQuality = stepSettings.motionQuality;
  settings.cameraReactive = Boolean(stepSettings.cameraReactive);
  settings.cameraPreview = Boolean(stepSettings.cameraPreview);
  settings.cameraStage = Boolean(stepSettings.cameraStage);
  settings.cameraReactionMode = stepSettings.cameraReactionMode;
  settings.cameraVideoStyle = stepSettings.cameraVideoStyle;
  settings.cameraHandMode = stepSettings.cameraHandMode;
  settings.cameraVideoPlacement = stepSettings.cameraVideoPlacement;
  settings.microText = stepSettings.microText;
  settings.motionPreset = stepSettings.motionPreset;
  applySnapshotTogglesToSettings(settings, modeT < 0.5 ? state.keyframes.a.toggles : state.keyframes.b.toggles);

  // Expose the from/to mode strings so render() can cross-fade two composite
  // layers and produce a smooth visual transition between mode pairs.
  settings.morphActive = t > 0.01 && t < 0.99;
  settings.morphT = t;
  settings.morphGraphicT = fxT;
  if (settings.morphActive) {
    settings.morphFromModes = {
      fillMode: fromSettings.fillMode,
      strokeMode: fromSettings.strokeMode,
      textureMode: fromSettings.textureMode,
      filterMode: fromSettings.filterMode,
      dotBodyMode: fromSettings.dotBodyMode,
      layoutMode: fromSettings.layoutMode,
      electricMode: fromSettings.electricMode,
      impulseMode: fromSettings.impulseMode,
      threeMode: fromSettings.threeMode,
    };
    settings.morphToModes = {
      fillMode: toSettings.fillMode,
      strokeMode: toSettings.strokeMode,
      textureMode: toSettings.textureMode,
      filterMode: toSettings.filterMode,
      dotBodyMode: toSettings.dotBodyMode,
      layoutMode: toSettings.layoutMode,
      electricMode: toSettings.electricMode,
      impulseMode: toSettings.impulseMode,
      threeMode: toSettings.threeMode,
    };
  }

  return settings;
}

function exportQualityFactor() {
  if (animationExportQuality === "draft") return 0.45;
  if (animationExportQuality === "balanced") return 0.68;
  if (animationExportQuality === "max") return 1;
  return 0.86;
}

function applyMotionSettings(settings, rawTime) {
  const amount = settings.motionAmount / 100;
  const duration = Math.max(0.1, settings.motionDuration);
  const shiftedTime = rawTime + (settings.motionPhaseShift / 360) * duration;
  const posterize = settings.motionSmooth ? 0 : settings.motionPosterize;
  const time = posterizeTime(shiftedTime, posterize);
  const phase = ((time / duration) % 1 + 1) % 1;
  const cycle = phase * Math.PI * 2;
  const wave = Math.sin(cycle);
  const drift = Math.cos(cycle);
  const pulse = triangle01(phase);
  const wiggleA = smoothNoise(Math.floor(time * 12) + 1) - 0.5;
  const wiggleB = smoothNoise(Math.floor(time * 17) + 9) - 0.5;
  const preset = settings.motionPreset;

  settings.motionTime = time;
  settings.motionPhase = phase;
  settings.motionPulse = pulse;
  settings.motionJitter = 0;
  settings.motionScale = 1;
  settings.motionCellJitter = 0;
  settings.motionScanOffset = 0;
  settings.motionMelt = 0;
  settings.motionActive = state.motion.playing || state.motion.time > 0.001 || rawTime !== state.motion.time;

  if (!settings.motionActive || amount <= 0) return settings;

  if (preset === "pulse") {
    settings.wave += (pulse - 0.5) * settings.motionWave * amount;
    settings.bulge += (pulse - 0.45) * settings.motionWave * 1.1 * amount;
    settings.depth += pulse * settings.motionDrift * 0.38 * amount;
    settings.motionScale = 1 + (pulse - 0.5) * 0.08 * amount;
  } else if (preset === "orbit") {
    settings.shear += drift * settings.motionDrift * 0.75 * amount;
    settings.twist += wave * settings.motionTwist * amount;
    settings.spin += drift * settings.motionTwist * 0.32 * amount;
    settings.perspective += wave * settings.motionDrift * 0.4 * amount;
    settings.motionOrbitX = Math.cos(cycle) * settings.motionDrift * 0.18 * amount;
    settings.motionOrbitY = Math.sin(cycle) * settings.motionDrift * 0.18 * amount;
  } else if (preset === "wiggle") {
    settings.wave += wiggleA * settings.motionWave * 1.5 * amount;
    settings.twist += wiggleB * settings.motionTwist * 1.5 * amount;
    settings.shear += (smoothNoise(Math.floor(time * 10) + 20) - 0.5) * settings.motionDrift * 1.3 * amount;
    settings.jitter += settings.motionAmount * 0.28;
    settings.motionJitter = settings.motionDrift * 0.18 * amount;
  } else if (preset === "glitch") {
    const snap = Math.floor(phase * 12);
    const gate = snap % 3 === 0 ? 1 : -0.25;
    settings.slice += gate * settings.motionDrift * 0.9 * amount;
    settings.jitter += Math.abs(gate) * settings.motionWave * 0.35 * amount;
    settings.shear += (smoothNoise(snap + 2) - 0.5) * settings.motionDrift * 1.6 * amount;
    settings.wave += (smoothNoise(snap + 8) - 0.5) * settings.motionWave * amount;
    settings.motionJitter = settings.motionDrift * 0.26 * amount;
  } else if (preset === "echo") {
    settings.trail += settings.motionDrift * 0.42 * amount;
    settings.depth += settings.motionDrift * 0.34 * amount;
    settings.wave += wave * settings.motionWave * 0.7 * amount;
    settings.twist += drift * settings.motionTwist * 0.7 * amount;
    settings.motionEcho = Math.max(settings.motionEcho, 5);
  } else if (preset === "current") {
    settings.electricMode = settings.electricMode === "off" ? "current" : settings.electricMode;
    settings.electricCurrent = Math.max(settings.electricCurrent, 74 + pulse * 46);
    settings.electricVoltage = Math.max(settings.electricVoltage, 58 + pulse * 42);
    settings.electricArcs = Math.max(settings.electricArcs, 3 + Math.round(pulse * 5));
    settings.electricNeon = Math.max(settings.electricNeon, 42 + pulse * 34);
    settings.wave += wave * settings.motionWave * 0.45 * amount;
  } else if (preset === "hum") {
    settings.electricMode = settings.electricMode === "off" ? "hum" : settings.electricMode;
    settings.electricCurrent = Math.max(settings.electricCurrent, 62);
    settings.electricFrequency = Math.max(settings.electricFrequency, 9);
    settings.motionJitter = settings.motionDrift * 0.12 * amount;
    settings.shear += Math.sin(cycle * 0.5) * settings.motionDrift * 0.25 * amount;
    settings.jitter += settings.motionAmount * 0.12;
  } else if (preset === "discharge") {
    const strike = Math.max(0, 1 - Math.abs(phase - 0.16) / 0.16);
    settings.electricMode = settings.electricMode === "off" ? "short" : settings.electricMode;
    settings.electricVoltage = Math.max(settings.electricVoltage, 48 + strike * 92);
    settings.electricArcs = Math.max(settings.electricArcs, 2 + Math.round(strike * 12));
    settings.electricOverload = Math.max(settings.electricOverload, strike * 96);
    settings.bulge += strike * settings.motionWave * 0.8 * amount;
    settings.depth += strike * settings.motionDrift * 0.7 * amount;
  } else if (preset === "overload") {
    const snap = Math.floor(phase * 18);
    settings.electricMode = settings.electricMode === "off" ? "overload" : settings.electricMode;
    settings.electricOverload = Math.max(settings.electricOverload, 54 + Math.abs(wave) * 58);
    settings.electricStatic = Math.max(settings.electricStatic, 36 + pulse * 50);
    settings.slice += (snap % 2 ? -1 : 1) * settings.motionDrift * 0.55 * amount;
    settings.motionJitter = settings.motionDrift * 0.2 * amount;
  } else if (preset === "scan") {
    settings.filterMode = settings.filterMode === "none" ? "lcd" : settings.filterMode;
    settings.motionScanOffset = settings.motionScan * (phase - 0.5) * 0.18 * amount;
    settings.slice += Math.sin(cycle * 2) * settings.motionScan * 0.38 * amount;
    settings.blockShift += (Math.floor(phase * 10) % 2 ? -1 : 1) * settings.motionScan * 0.24 * amount;
  } else if (preset === "flicker") {
    const flash = smoothNoise(Math.floor(time * 22) * 3.7);
    settings.filterMode = settings.filterMode === "none" ? "bloom" : settings.filterMode;
    settings.glow += flash * settings.motionStrobe * 0.28 * amount;
    settings.filterAmount = Math.max(settings.filterAmount, flash * settings.motionStrobe);
    settings.motionOpacity = Math.max(0.28, Math.min(1, 1 - (flash - 0.35) * settings.motionStrobe * 0.004 * amount));
  } else if (preset === "shake") {
    const snap = Math.floor(time * 18);
    settings.motionOrbitX = (smoothNoise(snap) - 0.5) * settings.motionDrift * 0.62 * amount;
    settings.motionOrbitY = (smoothNoise(snap + 8) - 0.5) * settings.motionDrift * 0.48 * amount;
    settings.motionJitter = Math.max(settings.motionJitter, settings.motionNoise * 0.42 * amount);
    settings.shear += (smoothNoise(snap + 20) - 0.5) * settings.motionDrift * amount;
  } else if (preset === "zoom") {
    settings.motionScale = 1 + Math.sin(cycle) * settings.motionZoom * 0.0028 * amount;
    settings.fisheye += settings.motionZoom * 0.34 * pulse * amount;
    settings.tunnelWarp += settings.motionZoom * 0.55 * wave * amount;
    settings.depth += pulse * settings.motionZoom * 0.38 * amount;
  } else if (preset === "spin3d") {
    settings.threeMode = settings.threeMode === "none" ? "ribbon" : settings.threeMode;
    settings.threeRotateY += wave * settings.motionRotate * 0.65 * amount;
    settings.threeRotateX += drift * settings.motionRotate * 0.38 * amount;
    settings.threeRotateZ += wave * settings.motionRotate * 0.22 * amount;
    settings.threeDepth = Math.max(settings.threeDepth, 70 + pulse * settings.motionZoom * 0.42);
  } else if (preset === "melt") {
    settings.motionMelt = (0.25 + pulse) * settings.motionDrift * amount;
    settings.wave += wave * settings.motionWave * 0.55 * amount;
    settings.bulge += pulse * settings.motionZoom * 0.34 * amount;
    settings.motionJitter = Math.max(settings.motionJitter, settings.motionNoise * 0.16 * amount);
  } else if (preset === "phase") {
    settings.orbitWarp += wave * settings.motionRotate * 0.75 * amount;
    settings.tunnelWarp += drift * settings.motionZoom * 0.7 * amount;
    settings.fanWarp += Math.sin(cycle * 2) * settings.motionWave * 0.35 * amount;
    settings.motionCellJitter = settings.motionCells * 0.18 * amount;
  } else if (preset === "vhs") {
    settings.filterMode = settings.filterMode === "none" ? "crt" : settings.filterMode;
    settings.textureMode = settings.textureMode === "none" ? "thermal" : settings.textureMode;
    settings.motionScanOffset = Math.sin(cycle * 3) * settings.motionScan * 0.28 * amount;
    settings.slice += (smoothNoise(Math.floor(time * 9)) - 0.5) * settings.motionScan * amount;
    settings.filterFeedback = Math.max(settings.filterFeedback, settings.motionNoise * 0.5);
  } else if (preset === "impulsejump") {
    const snap = Math.floor(time * (7 + settings.motionPosterize * 0.2));
    const smoothGate = 0.5 + Math.sin(cycle * 1.7) * 0.5;
    const gate = settings.motionSmooth ? smoothGate : snap % 4 === 0 ? 1 : snap % 5 === 0 ? -0.55 : 0.22;
    settings.impulseMode = settings.impulseMode === "off" ? "full" : settings.impulseMode;
    settings.impulseField = Math.max(settings.impulseField, 92 + pulse * 26);
    settings.impulseTopo = Math.max(settings.impulseTopo, 66 + Math.abs(wave) * 32);
    settings.impulseBit = Math.max(settings.impulseBit, 92);
    settings.impulseJump = Math.max(settings.impulseJump, 88);
    settings.impulseDebris = Math.max(settings.impulseDebris, 64 + pulse * 24);
    settings.impulseSparks = Math.max(settings.impulseSparks, 52 + Math.max(0, gate) * 38);
    settings.impulseBoot = Math.max(settings.impulseBoot, 48);
    settings.motionScanOffset += gate * settings.motionScan * 0.2 * amount;
    settings.blockShift += gate * settings.motionDrift * 0.18 * amount;
    settings.slice += gate * settings.motionScan * 0.32 * amount;
    settings.motionJitter = Math.max(settings.motionJitter, settings.motionNoise * 0.16 * amount);
  } else if (preset === "magnetic") {
    settings.electricMode = settings.electricMode === "off" ? "magnetic" : settings.electricMode;
    settings.threeMode = settings.threeMode === "none" ? "magnet" : settings.threeMode;
    settings.vectorPull += (pulse - 0.3) * settings.motionDrift * 0.8 * amount;
    settings.orbitWarp += wave * settings.motionRotate * 0.45 * amount;
    settings.motionCellJitter = settings.motionCells * 0.12 * amount;
  } else if (preset === "plasma") {
    settings.electricMode = settings.electricMode === "off" ? "full" : settings.electricMode;
    settings.threeMode = settings.threeMode === "none" ? "plasma" : settings.threeMode;
    settings.filterMode = settings.filterMode === "none" ? "thermal" : settings.filterMode;
    settings.electricNeon = Math.max(settings.electricNeon, 72 + pulse * 38);
    settings.electricStatic = Math.max(settings.electricStatic, 50 + Math.abs(wave) * 42);
    settings.threeRelief += pulse * settings.motionNoise * 0.55 * amount;
    settings.ripple += wave * settings.motionWave * 0.5 * amount;
  } else {
    settings.wave += wave * settings.motionWave * amount;
    settings.twist += drift * settings.motionTwist * amount;
    settings.arc += wave * settings.motionDrift * 0.34 * amount;
    settings.shear += drift * settings.motionDrift * 0.45 * amount;
    settings.spin += wave * settings.motionTwist * 0.22 * amount;
  }

  if (settings.motionStrobe > 0 && preset !== "flicker") {
    const strobe = smoothNoise(Math.floor(time * 18) + 91);
    settings.filterAmount = Math.max(settings.filterAmount, strobe * settings.motionStrobe * 0.72 * amount);
    settings.glow += strobe * settings.motionStrobe * 0.08 * amount;
  }
  if (settings.motionScan > 0 && preset !== "scan" && preset !== "vhs") {
    settings.slice += Math.sin(cycle * 1.5) * settings.motionScan * 0.18 * amount;
    settings.motionScanOffset += Math.cos(cycle * 2.2) * settings.motionScan * 0.05 * amount;
  }
  if (settings.motionNoise > 0) {
    settings.jitter += settings.motionNoise * 0.12 * amount;
    settings.motionJitter = Math.max(settings.motionJitter, settings.motionNoise * 0.09 * amount);
    settings.electricStatic = Math.max(settings.electricStatic, settings.motionNoise * 0.38 * amount);
  }
  if (settings.impulseJump > 0 && preset !== "impulsejump") {
    const jumpTick = Math.floor(time * (5 + settings.impulseJump * 0.045));
    const kick = settings.motionSmooth ? Math.sin(cycle * 1.6) * 0.32 : smoothNoise(jumpTick * 8.3) - 0.5;
    settings.motionScanOffset += kick * settings.impulseJump * 0.08 * amount;
    settings.blockShift += kick * settings.impulseJump * 0.08 * amount;
  }
  if (settings.motionZoom > 0 && preset !== "zoom") {
    settings.motionScale *= 1 + wave * settings.motionZoom * 0.0014 * amount;
  }
  if (settings.motionRotate > 0 && preset !== "spin3d") {
    settings.spin += wave * settings.motionRotate * 0.14 * amount;
    settings.threeRotateZ += drift * settings.motionRotate * 0.08 * amount;
  }
  if (settings.motionCells > 0 && preset !== "phase" && preset !== "magnetic") {
    settings.motionCellJitter = Math.max(settings.motionCellJitter, settings.motionCells * 0.12 * amount);
  }

  return settings;
}

function setStatus(text) {
  statusReadout.textContent = text;
}

// Toast notification system. Shows a banner at the top of the viewport
// that auto-dismisses after `ttl` ms. Optionally renders an action button
// (used for "Undo" affordances on destructive actions).
// ---------------------------------------------------------------------------
// Lock toggles on every numeric/select control.  Locked controls keep their
// current value when Randomize / applyPreset / Pair both / generative actions
// run. Locked state is stored in a Set and persisted via auto-save.
// ---------------------------------------------------------------------------
const lockedControls = new Set();
function setControlLocked(id, locked) {
  if (locked) lockedControls.add(id);
  else lockedControls.delete(id);
  const ctrl = controls[id];
  if (!ctrl) return;
  const label = ctrl.closest("label");
  if (label) label.classList.toggle("is-locked", locked);
  const btn = label?.querySelector(".lock-toggle");
  if (btn) btn.classList.toggle("locked", locked);
  scheduleAutoSave();
}
function isLocked(id) {
  return lockedControls.has(id);
}
function lockSvgClosed() {
  return '<svg viewBox="0 0 24 24"><path d="M6 11h12v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/><path d="M9 11V7a3 3 0 0 1 6 0v4" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
}
function lockSvgOpen() {
  return '<svg viewBox="0 0 24 24"><path d="M6 11h12v9a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z" opacity="0.5"/><path d="M9 11V7a3 3 0 0 1 5.5-1.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
}
function attachLockToggles() {
  document.querySelectorAll(".control").forEach((label) => {
    const range = label.querySelector('input[type="range"]');
    if (!range || !range.id) return;
    if (label.querySelector(".lock-toggle")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lock-toggle";
    btn.title = "Lock — не менять при Randomize / Preset / Pair";
    btn.innerHTML = lockSvgOpen();
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      const id = range.id;
      const willLock = !isLocked(id);
      setControlLocked(id, willLock);
      btn.innerHTML = willLock ? lockSvgClosed() : lockSvgOpen();
    });
    label.appendChild(btn);
  });
}

// ---------------------------------------------------------------------------
// Section reset — each panel-section gets a ↺ button in its title that
// resets all its numeric / select controls to default values.
// ---------------------------------------------------------------------------
function defaultControlValue(id) {
  // Defaults pulled from the rendered HTML defaultValue, falling back to 0/""
  const ctrl = controls[id] || document.querySelector(`#${id}`);
  if (!ctrl) return null;
  if (ctrl.type === "checkbox") return false;
  return ctrl.defaultValue ?? "";
}
function resetSection(section) {
  if (!section) return;
  let count = 0;
  section.querySelectorAll('input[type="range"], select, input[type="checkbox"], input[type="color"]').forEach((el) => {
    if (!el.id) return;
    if (lockedControls.has(el.id)) return;
    if (el.type === "checkbox") {
      el.checked = Boolean(el.defaultChecked);
    } else {
      el.value = el.defaultValue || "";
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    count += 1;
  });
  updateOutputs();
  queueRender();
  toast(`Section reset · ${count} controls`, { variant: "info", ttl: 1800 });
}
function attachSectionResetButtons() {
  document.querySelectorAll(".panel-section").forEach((section) => {
    const title = section.querySelector(".section-title");
    if (!title) return;
    if (title.querySelector(".section-reset")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "section-reset";
    btn.title = "Сбросить эту секцию";
    btn.textContent = "↺";
    btn.addEventListener("click", () => resetSection(section));
    title.appendChild(btn);
  });
}

// ---------------------------------------------------------------------------
// Context menus — preset grid + canvas. One singleton menu element reused.
// ---------------------------------------------------------------------------
let ctxMenuEl = null;
function closeContextMenu() {
  if (ctxMenuEl) {
    ctxMenuEl.remove();
    ctxMenuEl = null;
  }
}
function openContextMenu(items, x, y) {
  closeContextMenu();
  const menu = document.createElement("div");
  menu.className = "context-menu";
  items.forEach((item) => {
    if (item === "-") {
      const sep = document.createElement("div");
      sep.className = "sep";
      menu.appendChild(sep);
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      try { item.action(); } catch (e) { console.warn("context action", e); }
      closeContextMenu();
    });
    menu.appendChild(btn);
  });
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  document.body.appendChild(menu);
  ctxMenuEl = menu;
  // Clamp to viewport
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 4}px`;
  if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 4}px`;
}
document.addEventListener("click", (event) => {
  if (ctxMenuEl && !ctxMenuEl.contains(event.target)) closeContextMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && ctxMenuEl) closeContextMenu();
});

// Theme toggle
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { window.localStorage.setItem("electro.theme.v1", theme); } catch (e) {}
}
function getCurrentTheme() {
  return document.documentElement.dataset.theme || "dark";
}

// ---------------------------------------------------------------------------
// Music markers — timestamps on the loaded audio track that are paired
// with editor snapshots. When playback crosses a marker, its snapshot is
// auto-applied so the visuals jump to the matching look. Hotkey: M.
// ---------------------------------------------------------------------------
let nextMarkerId = 1;
let lastMarkerPlaybackTime = 0;

function addAudioMarker(time, label) {
  if (!audioEngine.state.hasTrack) {
    toast("Загрузи трек чтобы ставить маркеры", { variant: "warn" });
    return;
  }
  const t = Math.max(0, Math.min(audioEngine.state.duration || time, time));
  const snap = captureDesignSnapshot();
  snap.text = controls.textInput?.value || "";
  snap.blockText = state.blockText;
  const marker = {
    id: nextMarkerId++,
    time: t,
    label: label || formatTime(t),
    snapshot: snap,
  };
  state.audioMarkers.push(marker);
  state.audioMarkers.sort((a, b) => a.time - b.time);
  drawWaveform();
  syncMarkersList();
  scheduleSaveCues();
  scheduleAutoSave();
  toast(`Marker · ${formatTime(t)}`, { variant: "info", ttl: 1800 });
}

function removeAudioMarker(id) {
  const before = state.audioMarkers.slice();
  state.audioMarkers = state.audioMarkers.filter((m) => m.id !== id);
  drawWaveform();
  syncMarkersList();
  scheduleSaveCues();
  scheduleAutoSave();
  toast("Marker removed", {
    action: "Undo",
    ttl: 4000,
    onAction: () => {
      state.audioMarkers = before;
      drawWaveform();
      syncMarkersList();
    },
  });
}

function applyAudioMarker(marker) {
  if (!marker || !marker.snapshot) return;
  restoreDesignSnapshot(marker.snapshot);
  if (marker.snapshot.text != null && controls.textInput) controls.textInput.value = marker.snapshot.text;
  if (marker.snapshot.blockText != null) state.blockText = marker.snapshot.blockText;
  syncBlockModeUI();
  syncToggleButtons();
  syncMotionButtons();
  updateOutputs();
  queueRender();
}

function syncMarkersList() {
  const host = document.querySelector("#audioMarkersList");
  if (!host) return;
  host.innerHTML = "";
  if (!state.audioMarkers.length) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  state.audioMarkers.forEach((m) => {
    const chip = document.createElement("button");
    chip.className = "audio-marker-chip";
    chip.type = "button";
    chip.title = `Apply marker at ${formatTime(m.time)}`;
    chip.innerHTML = `<span>${formatTime(m.time)}</span><span class="audio-marker-remove" data-id="${m.id}" title="Remove">×</span>`;
    chip.addEventListener("click", (event) => {
      if (event.target.classList.contains("audio-marker-remove")) {
        removeAudioMarker(m.id);
        return;
      }
      audioEngine.seek(m.time);
      applyAudioMarker(m);
    });
    host.appendChild(chip);
  });
}

// Called from the audio meter loop. If playback crossed a marker since the
// last frame, apply that marker's snapshot.
function checkAudioMarkerCrossings() {
  if (!state.audioMarkers.length) return;
  if (!audioEngine.state.hasTrack || !audioEngine.state.playing) {
    lastMarkerPlaybackTime = audioEngine.state.currentTime;
    return;
  }
  const now = audioEngine.state.currentTime;
  const prev = lastMarkerPlaybackTime;
  // Handle wrap-around if user scrubbed backward.
  if (now < prev - 0.4) {
    lastMarkerPlaybackTime = now;
    return;
  }
  for (const m of state.audioMarkers) {
    if (m.time > prev && m.time <= now) {
      applyAudioMarker(m);
    }
  }
  lastMarkerPlaybackTime = now;
}

// ---------------------------------------------------------------------------
// Lyrics timeline — separate from markers. Each entry is { id, time, text }.
// While lyricsMode is on, playback crossings trigger an animated transition
// of the main textInput value from current text → entry.text using the
// configured transition (typewriter by default). Toggling the mode off
// restores the textInput value that was there before the mode was enabled.
// ---------------------------------------------------------------------------
let nextLyricsId = 1;
let lyricsLastPlaybackTime = 0;
let lyricsPreModeText = "";
let lyricsActiveLineId = null; // for UI highlight
let lyricsLastAppliedText = ""; // last value we wrote to textInput
let lyricsLineGlitchTick = 0; // monotonic seed for glitch transition

// Persistence stub — real impl set in cue-persistence section. Defined as a
// noop here so functions can call it unconditionally during init.
let scheduleSaveCues = () => {};

function addLyric(time, text, options = {}) {
  if (!audioEngine.state.hasTrack) {
    toast("Загрузи трек чтобы ставить lyrics", { variant: "warn" });
    return null;
  }
  let t = Math.max(0, Math.min(audioEngine.state.duration || time, time));
  if (options.snapToBeat) {
    t = snapTimeToBeat(t);
  }
  const line = {
    id: nextLyricsId++,
    time: t,
    text: text || "",
    // Per-line overrides — null means "fall through to global default".
    transition: options.transition || null,
    duration: options.duration || null,
    anchor: options.anchor || null,
  };
  state.lyrics.push(line);
  state.lyrics.sort((a, b) => a.time - b.time);
  drawWaveform();
  syncLyricsList();
  scheduleSaveCues();
  scheduleAutoSave();
  if (!options.silent) {
    toast(`Lyric · ${formatTime(t)}${line.text ? " · " + line.text.slice(0, 20) : ""}`, { variant: "info", ttl: 1500 });
  }
  return line;
}

// Round a timestamp to the nearest beat using detected BPM. Falls through to
// the original time if BPM hasn't been estimated yet. Honoured by ⇧L.
function snapTimeToBeat(time) {
  const bpm = lastAudioBands?.bpm || 0;
  if (bpm <= 0) return time;
  const beat = 60 / bpm;
  return Math.round(time / beat) * beat;
}

function removeLyric(id) {
  const before = state.lyrics.slice();
  state.lyrics = state.lyrics.filter((l) => l.id !== id);
  drawWaveform();
  syncLyricsList();
  scheduleSaveCues();
  scheduleAutoSave();
  toast("Lyric removed", {
    action: "Undo",
    ttl: 4000,
    onAction: () => {
      state.lyrics = before;
      drawWaveform();
      syncLyricsList();
      scheduleSaveCues();
    },
  });
}

function updateLyric(id, patch) {
  const line = state.lyrics.find((l) => l.id === id);
  if (!line) return;
  Object.assign(line, patch);
  // Re-sort if time changed.
  if (patch.time != null) state.lyrics.sort((a, b) => a.time - b.time);
  syncLyricsList();
  drawWaveform();
  scheduleSaveCues();
  scheduleAutoSave();
}

function renameLyric(id, text) {
  updateLyric(id, { text });
}

function resetAllLyrics() {
  if (!state.lyrics.length) {
    toast("Список уже пуст", { variant: "info", ttl: 1200 });
    return;
  }
  const before = state.lyrics.slice();
  state.lyrics = [];
  syncLyricsList();
  drawWaveform();
  scheduleSaveCues();
  scheduleAutoSave();
  toast(`${before.length} lyric lines cleared`, {
    action: "Undo",
    ttl: 5000,
    onAction: () => {
      state.lyrics = before;
      syncLyricsList();
      drawWaveform();
      scheduleSaveCues();
    },
  });
}

// Bulk paste + tap-to-time. User pastes the full lyrics into a textarea,
// clicks Load → those lines become state.lyricsQueue. Each L (or + line)
// while playback is running stamps the head of the queue at currentTime.
function loadLyricsBulkFromText(text) {
  const lines = (text || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  state.lyricsQueue = lines;
  updateLyricsQueueIndicator();
  if (lines.length) {
    toast(`${lines.length} строк в очереди · жми L во время воспроизведения`, {
      variant: "info",
      ttl: 3200,
    });
  }
}

function clearLyricsQueue() {
  state.lyricsQueue = [];
  if (controls.lyricsBulkTextarea) controls.lyricsBulkTextarea.value = "";
  updateLyricsQueueIndicator();
}

function popLyricsQueue() {
  if (!state.lyricsQueue?.length) return null;
  const next = state.lyricsQueue.shift();
  updateLyricsQueueIndicator();
  return next;
}

function peekLyricsQueue() {
  return state.lyricsQueue?.[0] || null;
}

function updateLyricsQueueIndicator() {
  const slot = controls.lyricsBulkRemaining;
  if (!slot) return;
  const len = state.lyricsQueue?.length || 0;
  if (len === 0) {
    slot.textContent = "";
    slot.hidden = true;
    return;
  }
  slot.hidden = false;
  const next = (state.lyricsQueue[0] || "").slice(0, 28);
  slot.textContent = `${len} в очереди · след: «${next}${state.lyricsQueue[0]?.length > 28 ? "…" : ""}»`;
}

// LRC karaoke format. Parses lines like:
//   [00:14.20]Strong words
//   [01:05.50]Second line
// Supports multiple timestamps per line (rare but legal in LRC).
function parseLrc(text) {
  const lines = [];
  const re = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
  String(text || "").split("\n").forEach((rawLine) => {
    const stamps = [];
    let match;
    re.lastIndex = 0;
    while ((match = re.exec(rawLine)) !== null) {
      const mm = Number(match[1]);
      const ss = Number(match[2]);
      const ms = Number((match[3] || "0").padEnd(3, "0").slice(0, 3));
      stamps.push(mm * 60 + ss + ms / 1000);
    }
    if (!stamps.length) return;
    const txt = rawLine.replace(re, "").trim();
    if (!txt) return; // metadata lines or empty
    stamps.forEach((t) => lines.push({ time: t, text: txt }));
  });
  return lines;
}

function exportLrc() {
  if (!state.lyrics.length) {
    toast("Нет строчек для экспорта", { variant: "warn" });
    return;
  }
  const lines = state.lyrics.map((l) => {
    const mm = Math.floor(l.time / 60).toString().padStart(2, "0");
    const rest = (l.time - Math.floor(l.time / 60) * 60).toFixed(2).padStart(5, "0");
    return `[${mm}:${rest}]${l.text || ""}`;
  });
  const trackName = audioEngine.state.trackName || "lyrics";
  const safeName = trackName.replace(/\.[^.]+$/, "").replace(/[^\w\d-]+/g, "_").slice(0, 60);
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}.lrc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast(`${lines.length} строк сохранено в ${safeName}.lrc`, { variant: "info", ttl: 2500 });
}

// Merged timeline cues — used by N / P hotkeys. Markers + lyrics get
// sorted by time, with no de-duplication (two cues at the same instant
// count as two stops).
function collectCues() {
  const cues = [];
  if (state.audioMarkers) {
    state.audioMarkers.forEach((m) => cues.push({ time: m.time, type: "marker", ref: m }));
  }
  if (state.lyrics) {
    state.lyrics.forEach((l) => cues.push({ time: l.time, type: "lyric", ref: l }));
  }
  cues.sort((a, b) => a.time - b.time);
  return cues;
}

function jumpCue(direction) {
  const cues = collectCues();
  if (!cues.length) {
    toast("Нет cue точек (M / L)", { variant: "warn", ttl: 1600 });
    return;
  }
  const now = audioEngine.state.currentTime || 0;
  let target;
  if (direction > 0) {
    target = cues.find((c) => c.time > now + 0.01);
  } else {
    for (let i = cues.length - 1; i >= 0; i -= 1) {
      if (cues[i].time < now - 0.01) {
        target = cues[i];
        break;
      }
    }
  }
  if (!target) {
    toast(direction > 0 ? "Последняя cue" : "Первая cue", { variant: "info", ttl: 1400 });
    return;
  }
  audioEngine.seek(target.time);
  if (target.type === "marker") applyAudioMarker(target.ref);
}

async function importLrcFromFile(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = parseLrc(text);
    if (!parsed.length) {
      toast("LRC не распознан", { variant: "warn" });
      return;
    }
    const before = state.lyrics.slice();
    parsed.forEach((p) => addLyric(p.time, p.text, { silent: true }));
    toast(`${parsed.length} строк импортировано из ${file.name}`, {
      variant: "info",
      ttl: 3500,
      action: "Undo",
      onAction: () => {
        state.lyrics = before;
        syncLyricsList();
        drawWaveform();
        scheduleSaveCues();
      },
    });
  } catch (error) {
    toast(`LRC import failed: ${error.message || error}`, { variant: "warn", ttl: 3500 });
  }
}

function toggleLyricsMode(force) {
  const next = typeof force === "boolean" ? force : !state.lyricsMode;
  if (next === state.lyricsMode) return;
  state.lyricsMode = next;
  if (controls.lyricsPanel) controls.lyricsPanel.hidden = !next;
  if (controls.lyricsModeToggle) {
    controls.lyricsModeToggle.classList.toggle("active", next);
    controls.lyricsModeToggle.setAttribute("aria-pressed", next ? "true" : "false");
    controls.lyricsModeToggle.textContent = next ? "Lyrics · on" : "Lyrics · off";
  }
  if (next) {
    lyricsPreModeText = controls.textInput?.value || "";
    lyricsLastPlaybackTime = audioEngine.state.currentTime || 0;
    lyricsActiveTransition = null;
    toast("Lyrics mode · on. Жми L чтобы поставить строчку.", { variant: "info", ttl: 2200 });
  } else {
    if (controls.textInput && lyricsPreModeText) {
      controls.textInput.value = lyricsPreModeText;
      controls.textInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
    lyricsActiveTransition = null;
    toast("Lyrics mode · off", { variant: "info", ttl: 1400 });
  }
  drawWaveform();
  scheduleAutoSave();
}

function escapeHtml(str) {
  return String(str || "").replace(/[<>&"']/g, (c) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

function syncLyricsList() {
  const host = controls.lyricsList || document.querySelector("#lyricsList");
  if (!host) return;
  host.innerHTML = "";
  if (!state.lyrics.length) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  state.lyrics.forEach((l) => {
    const chip = document.createElement("div");
    chip.className = "lyric-chip";
    chip.dataset.lyricId = String(l.id);
    if (l.id === lyricsActiveLineId) chip.classList.add("active");
    chip.title = "Click — seek · Double-click — edit · × — remove";
    const safeText = escapeHtml(l.text || "—");
    chip.innerHTML = `<span class="lyric-chip-time">${formatTime(l.time)}</span>` +
      `<span class="lyric-chip-text">${safeText}</span>` +
      `<button class="lyric-chip-edit" type="button" aria-label="Edit" title="Edit">✎</button>` +
      `<button class="lyric-chip-remove" type="button" aria-label="Remove" title="Remove">×</button>`;
    chip.addEventListener("click", (event) => {
      if (event.target.closest(".lyric-chip-remove")) {
        removeLyric(l.id);
        return;
      }
      if (event.target.closest(".lyric-chip-edit")) {
        openLyricEditor(chip, l);
        return;
      }
      audioEngine.seek(l.time);
    });
    chip.addEventListener("dblclick", () => openLyricEditor(chip, l));
    host.appendChild(chip);
  });
}

// Replace the chip's contents with an inline editor for one line. On Save,
// re-renders the list to flush the editor.
function openLyricEditor(chip, line) {
  if (chip.classList.contains("editing")) return;
  chip.classList.add("editing");
  const transitionOpts = ["typewriter", "typewriter-words", "glitch", "hold", "crossfade"];
  const anchorOpts = ["end", "center", "start"];
  const html = `
    <div class="lyric-editor">
      <label class="lyric-editor-row">
        <span>Текст</span>
        <input type="text" class="lyric-editor-text" value="${escapeHtml(line.text)}" />
      </label>
      <div class="lyric-editor-grid">
        <label>
          <span>Время</span>
          <input type="number" class="lyric-editor-time" step="0.01" min="0" value="${line.time.toFixed(2)}" />
        </label>
        <label>
          <span>Длительность</span>
          <input type="number" class="lyric-editor-duration" step="0.05" min="0.05" placeholder="${state.lyricsDuration || 0.6}" value="${line.duration ?? ""}" />
        </label>
        <label>
          <span>Transition</span>
          <select class="lyric-editor-transition">
            <option value="">(default)</option>
            ${transitionOpts.map((t) => `<option value="${t}"${line.transition === t ? " selected" : ""}>${t}</option>`).join("")}
          </select>
        </label>
        <label>
          <span>Anchor</span>
          <select class="lyric-editor-anchor">
            <option value="">(default)</option>
            ${anchorOpts.map((a) => `<option value="${a}"${line.anchor === a ? " selected" : ""}>${a}</option>`).join("")}
          </select>
        </label>
      </div>
      <div class="lyric-editor-actions">
        <button type="button" class="lyric-editor-save mini-text-button">Save</button>
        <button type="button" class="lyric-editor-cancel mini-text-button">Cancel</button>
      </div>
    </div>
  `;
  chip.innerHTML = html;
  const textInput = chip.querySelector(".lyric-editor-text");
  const timeInput = chip.querySelector(".lyric-editor-time");
  const durationInput = chip.querySelector(".lyric-editor-duration");
  const transitionSelect = chip.querySelector(".lyric-editor-transition");
  const anchorSelect = chip.querySelector(".lyric-editor-anchor");
  const save = () => {
    const patch = {
      text: textInput.value,
      time: Math.max(0, Number(timeInput.value) || line.time),
      duration: durationInput.value === "" ? null : Math.max(0.05, Number(durationInput.value)),
      transition: transitionSelect.value || null,
      anchor: anchorSelect.value || null,
    };
    updateLyric(line.id, patch);
  };
  chip.querySelector(".lyric-editor-save").addEventListener("click", (event) => {
    event.stopPropagation();
    save();
  });
  chip.querySelector(".lyric-editor-cancel").addEventListener("click", (event) => {
    event.stopPropagation();
    syncLyricsList();
  });
  // Enter saves, Esc cancels — feel responsive.
  textInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save();
    } else if (event.key === "Escape") {
      event.preventDefault();
      syncLyricsList();
    }
  });
  textInput.focus();
  textInput.select();
}

// Compute the transition window [start, end] for a line, given its anchor.
// "start"  → animation begins at line.time, finishes at line.time + duration
// "center" → line.time is the midpoint
// "end"    → animation finishes at line.time (default — best beat sync)
function lyricsWindow(line, defaults) {
  const duration = Math.max(0.05, line.duration || defaults.duration || 0.6);
  const anchor = line.anchor || defaults.anchor || "end";
  let start;
  let end;
  if (anchor === "start") {
    start = line.time;
    end = line.time + duration;
  } else if (anchor === "center") {
    start = line.time - duration / 2;
    end = line.time + duration / 2;
  } else {
    start = line.time - duration;
    end = line.time;
  }
  return { start, end, duration };
}

// Compute the intermediate text for a transition at the given progress (0..1).
// Includes a blinking cursor on typewriter when active. Pure-ish (uses a
// monotonic glitch tick + Math.random — fine for visuals).
function computeLyricsTransitionText(fromText, toText, progress, type, opts = {}) {
  if (progress <= 0) return fromText;
  if (progress >= 1) return toText;
  if (type === "typewriter" || type === "typewriter-words") {
    let body;
    if (type === "typewriter-words") {
      // Word-by-word: first half erases fromText words, second half types toText words.
      const fromWords = fromText.split(/(\s+)/);
      const toWords = toText.split(/(\s+)/);
      if (progress < 0.5) {
        const p = progress * 2;
        const count = Math.max(0, Math.round(fromWords.length * (1 - p)));
        body = fromWords.slice(0, count).join("");
      } else {
        const p = (progress - 0.5) * 2;
        const count = Math.max(0, Math.round(toWords.length * p));
        body = toWords.slice(0, count).join("");
      }
    } else if (progress < 0.5) {
      const p = progress * 2;
      const len = Math.max(0, Math.round(fromText.length * (1 - p)));
      body = fromText.slice(0, len);
    } else {
      const p = (progress - 0.5) * 2;
      const len = Math.max(0, Math.round(toText.length * p));
      body = toText.slice(0, len);
    }
    if (opts.cursor) {
      // 4Hz blink — visible during the whole transition window. We use
      // performance.now() so it's stable regardless of progress steps.
      const t = (performance.now() / 250) | 0;
      if (t % 2 === 0) body += "|";
    }
    return body;
  }
  if (type === "glitch") {
    const target = progress < 0.5 ? fromText : toText;
    const maxLen = Math.max(fromText.length, toText.length);
    const glitchStrength = Math.max(0, 1 - Math.abs(progress - 0.5) * 2);
    const chars = "█▓▒░01∆#§%&*+=-_~/\\|<>";
    lyricsLineGlitchTick = (lyricsLineGlitchTick + 1) | 0;
    let out = "";
    for (let i = 0; i < maxLen; i += 1) {
      const realCh = target[i] || " ";
      if (Math.random() < glitchStrength * 0.6) {
        out += chars[Math.floor(Math.random() * chars.length)];
      } else {
        out += realCh;
      }
    }
    return out.replace(/\s+$/, "");
  }
  if (type === "hold") {
    // Hold fromText (or empty) for the first 80% of the window, then snap
    // to toText. Visually feels like a "drop" — line appears in one go.
    return progress < 0.85 ? "" : toText;
  }
  // crossfade — step at midpoint (text-domain; visual alpha lerp would need
  // a render-pipeline change).
  return progress < 0.5 ? fromText : toText;
}

// State-machine tick. Each frame recomputes which line "owns" the current
// playback time, and renders its transitioning or settled text. No persistent
// transition state — derived from now + state.lyrics every call.
function tickLyrics() {
  if (!state.lyricsMode) return;
  if (!audioEngine.state.hasTrack) return;
  // When paused, don't trample user edits — but still apply once after a
  // seek so the user sees the correct line for the new position.
  const now = audioEngine.state.currentTime;
  const prev = lyricsLastPlaybackTime;
  const playing = audioEngine.state.playing;
  const wasSeek = Math.abs(now - prev) > 0.4;
  lyricsLastPlaybackTime = now;
  if (!playing && !wasSeek) return;

  if (!state.lyrics.length) {
    // No lyrics — nothing to override.
    if (lyricsActiveLineId !== null) {
      lyricsActiveLineId = null;
      syncActiveLyricHighlight();
    }
    return;
  }

  const defaults = {
    transition: state.lyricsTransition || "typewriter",
    duration: state.lyricsDuration || 0.6,
    anchor: state.lyricsAnchor || "end",
  };

  // Walk lines in time order. Track the line whose transition window contains
  // `now` (active transition), or the most recent line whose window has
  // already passed (settled text).
  let activeLine = null;
  let activeWindow = null;
  let activeType = null;
  let activeIndex = -1;
  let settledLine = null;

  for (let i = 0; i < state.lyrics.length; i += 1) {
    const l = state.lyrics[i];
    const win = lyricsWindow(l, defaults);
    if (now < win.start) break;
    if (now <= win.end) {
      activeLine = l;
      activeWindow = win;
      activeType = l.transition || defaults.transition;
      activeIndex = i;
      break;
    }
    settledLine = l;
  }

  let target;
  if (activeLine) {
    // Find fromText: previous settled line (or pre-mode text if first).
    const fromText = activeIndex > 0
      ? (state.lyrics[activeIndex - 1].text || "")
      : (lyricsPreModeText || "");
    const progress = (now - activeWindow.start) / activeWindow.duration;
    target = computeLyricsTransitionText(
      fromText,
      activeLine.text || "",
      progress,
      activeType,
      { cursor: activeType === "typewriter" || activeType === "typewriter-words" },
    );
    if (lyricsActiveLineId !== activeLine.id) {
      lyricsActiveLineId = activeLine.id;
      syncActiveLyricHighlight();
    }
  } else if (settledLine) {
    target = settledLine.text || "";
    if (lyricsActiveLineId !== settledLine.id) {
      lyricsActiveLineId = settledLine.id;
      syncActiveLyricHighlight();
    }
  } else {
    // Before any line — show pre-mode text.
    target = lyricsPreModeText || "";
    if (lyricsActiveLineId !== null) {
      lyricsActiveLineId = null;
      syncActiveLyricHighlight();
    }
  }

  if (controls.textInput && controls.textInput.value !== target) {
    controls.textInput.value = target;
    lyricsLastAppliedText = target;
    controls.textInput.dispatchEvent(new Event("input", { bubbles: true }));
  }
  updateLyricChipIndicator(activeLine || settledLine);
}

// Lightweight DOM toggle — fast enough to call on every active-line switch
// (not every frame).
function syncActiveLyricHighlight() {
  const host = controls.lyricsList;
  if (!host || host.hidden) return;
  const chips = host.querySelectorAll(".lyric-chip");
  chips.forEach((chip) => {
    const id = Number(chip.dataset.lyricId);
    const isActive = id === lyricsActiveLineId;
    chip.classList.toggle("active", isActive);
    if (isActive) {
      // Scroll into view inside the panel without scrolling the whole page.
      const panelTop = host.scrollTop;
      const chipTop = chip.offsetTop;
      const chipBottom = chipTop + chip.offsetHeight;
      const panelBottom = panelTop + host.clientHeight;
      if (chipTop < panelTop || chipBottom > panelBottom) {
        host.scrollTop = chipTop - host.clientHeight / 2 + chip.offsetHeight / 2;
      }
    }
  });
}

function updateLyricChipIndicator(line) {
  const slot = controls.audioChipLyric;
  if (!slot) return;
  if (!state.lyricsMode || !line) {
    slot.hidden = true;
    slot.textContent = "";
    return;
  }
  slot.hidden = false;
  const t = (line.text || "").trim();
  slot.textContent = t ? `♪ ${t.length > 30 ? t.slice(0, 30) + "…" : t}` : `♪ ${formatTime(line.time)}`;
}

// ---------------------------------------------------------------------------
// Audio waveform preview — decodes the loaded file once and draws a static
// peak envelope under the seek slider. Clicking the waveform seeks.
// ---------------------------------------------------------------------------
let waveformPeaks = null;
let waveformTrackName = "";
async function renderAudioWaveform(file) {
  const cv = controls.audioWaveform;
  if (!cv || !file) return;
  const ctxCv = cv.getContext("2d");
  ctxCv.clearRect(0, 0, cv.width, cv.height);
  try {
    const buf = await file.arrayBuffer();
    const tempCtx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 44100 * 10, 44100);
    const decoded = await tempCtx.decodeAudioData(buf.slice(0));
    const ch = decoded.getChannelData(0);
    const buckets = cv.width;
    const step = Math.max(1, Math.floor(ch.length / buckets));
    const peaks = new Float32Array(buckets);
    for (let i = 0; i < buckets; i += 1) {
      let max = 0;
      const from = i * step;
      const to = Math.min(ch.length, from + step);
      for (let j = from; j < to; j += 1) {
        const v = Math.abs(ch[j]);
        if (v > max) max = v;
      }
      peaks[i] = max;
    }
    waveformPeaks = peaks;
    waveformTrackName = file.name;
    drawWaveform();
  } catch (e) {
    // Decode failed (e.g. unsupported codec) — draw a flat placeholder.
    ctxCv.fillStyle = "rgba(234, 231, 220, 0.18)";
    ctxCv.fillRect(0, cv.height / 2 - 1, cv.width, 2);
  }
}
function drawWaveform() {
  const cv = controls.audioWaveform;
  if (!cv || !waveformPeaks) return;
  const ctxCv = cv.getContext("2d");
  ctxCv.clearRect(0, 0, cv.width, cv.height);
  const mid = cv.height / 2;
  const playback = audioEngine.state.duration > 0
    ? audioEngine.state.currentTime / audioEngine.state.duration
    : 0;
  ctxCv.fillStyle = "rgba(234, 231, 220, 0.18)";
  waveformPeaks.forEach((p, i) => {
    const h = Math.max(1, p * cv.height);
    ctxCv.fillRect(i, mid - h / 2, 1, h);
  });
  // Played portion in green.
  ctxCv.fillStyle = "rgba(101, 240, 161, 0.7)";
  const playEnd = Math.floor(playback * cv.width);
  waveformPeaks.slice(0, playEnd).forEach((p, i) => {
    const h = Math.max(1, p * cv.height);
    ctxCv.fillRect(i, mid - h / 2, 1, h);
  });
  // Markers — bright vertical lines at their timestamps.
  if (state.audioMarkers && state.audioMarkers.length && audioEngine.state.duration > 0) {
    ctxCv.fillStyle = "rgba(255, 42, 168, 0.85)";
    state.audioMarkers.forEach((m) => {
      const x = Math.floor((m.time / audioEngine.state.duration) * cv.width);
      ctxCv.fillRect(x, 0, 1, cv.height);
      ctxCv.fillRect(x - 1, 0, 3, 4);
      ctxCv.fillRect(x - 1, cv.height - 4, 3, 4);
    });
  }
  // Lyrics — cyan vertical lines, dashed pattern so they read different from
  // markers when both exist on the same timeline.
  if (state.lyrics && state.lyrics.length && audioEngine.state.duration > 0) {
    ctxCv.fillStyle = state.lyricsMode
      ? "rgba(80, 220, 255, 0.9)"
      : "rgba(80, 220, 255, 0.4)";
    state.lyrics.forEach((l) => {
      const x = Math.floor((l.time / audioEngine.state.duration) * cv.width);
      // Dashed vertical line: 3px on, 3px off.
      for (let y = 0; y < cv.height; y += 6) {
        ctxCv.fillRect(x, y, 1, 3);
      }
    });
  }
}

// Shortcuts modal — opens a <dialog> with the cheatsheet.
function showShortcutsModal() {
  const dialog = document.querySelector("#shortcutsModal");
  if (!dialog) return;
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
  const close = document.querySelector("#shortcutsCloseButton");
  if (close && !close._wired) {
    close._wired = true;
    close.addEventListener("click", () => dialog.close());
  }
}

// Generic "destructive with undo" wrapper. Captures snapshot, runs action,
// shows a toast with an Undo button that restores the snapshot.
function withUndoToast(label, action, options = {}) {
  const before = captureDesignSnapshot();
  before.text = controls.textInput?.value || "";
  before.blockText = state.blockText;
  action();
  toast(`${label} cleared`, {
    action: "Undo",
    ttl: options.ttl ?? 4500,
    onAction: () => {
      restoreDesignSnapshot(before);
      if (before.text != null && controls.textInput) controls.textInput.value = before.text;
      if (before.blockText != null) state.blockText = before.blockText;
      syncBlockModeUI();
      syncToggleButtons();
      syncMotionButtons();
      updateOutputs();
      queueRender();
    },
  });
}

// Tooltips for every meaningful control — applied as title attributes on
// page load. Keeps HTML clean and lets us iterate copy in one place.
const CONTROL_TOOLTIPS = {
  textInput: "Основной текст логотипа",
  fontSize: "Размер шрифта в пикселях",
  fontWeight: "Толщина шрифта (100 тонкий / 950 black)",
  tracking: "Расстояние между буквами",
  italic: "Наклон букв в градусах",
  // Warp
  wave: "Волновая деформация по горизонтали",
  frequency: "Количество циклов волны",
  twist: "Скручивание текста вокруг центра",
  shear: "Горизонтальный сдвиг (skew)",
  pinch: "Сжатие текста к центру",
  jitter: "Случайное дрожание точек",
  trail: "Шлейф / эхо за буквами",
  depth: "Глубина 3D-эффекта",
  arc: "Изгиб текста дугой",
  bulge: "Раздувание букв из центра",
  perspective: "Перспективное сужение",
  slice: "Горизонтальные разрезы",
  spin: "Поворот всего текста",
  ripple: "Концентрические волны",
  blockShift: "Сдвиг блоков по вертикали",
  fisheye: "Линза рыбий глаз",
  vectorPull: "Векторное растяжение",
  orbitWarp: "Орбитальное искажение",
  tunnelWarp: "Туннельная деформация",
  fanWarp: "Веерное расхождение",
  // FX
  fillAlpha: "Прозрачность заливки",
  patternScale: "Размер паттерна заливки",
  strokeWidth: "Толщина обводки",
  strokeOffset: "Смещение обводки от буквы",
  outlineLayers: "Количество слоёв обводки",
  outlineGap: "Зазор между слоями обводки",
  strokeBreak: "Разрывы в обводке",
  inlineCut: "Внутренние разрезы букв",
  holePunch: "Дыры в теле букв",
  pixelate: "Пикселизация",
  roughen: "Грубость контура",
  dotSize: "Размер точек dot-body",
  dotSpacing: "Расстояние между точками",
  dotDropout: "% пропущенных точек",
  dotJitter: "Дрожание точек",
  edgeImpulse: "Импульс на крае букв",
  edgeClump: "Слипание точек на крае",
  edgeDotSize: "Размер точек на крае",
  edgeSpread: "Распыление за край",
  edgeBreak: "Разрывы края",
  glow: "Свечение вокруг букв",
  textureAmount: "Сила текстуры",
  filterAmount: "Сила пост-фильтра",
  filterBlur: "Размытие пост-фильтра",
  filterContrast: "Контраст пост-фильтра",
  filterFeedback: "Обратная связь пост-фильтра",
  // Impulse
  impulseField: "Плотность поля импульса",
  impulseBend: "Изгиб импульса",
  impulseBit: "1-bit резкость",
  impulseSparks: "Искры",
  impulseJump: "Прыжки сигнала",
  impulseDebris: "Осколки / debris",
  impulseTopo: "Топографические линии",
  impulseBoot: "Boot-вспышка",
  impulseReadability: "Защита читаемости",
  impulseRays: "Лучи",
  impulseRings: "Концентрические кольца",
  impulseTicks: "Тики / деления",
  // Layout
  layoutSplit: "Разделение layout",
  layoutTilt: "Наклон layout",
  layoutInset: "Внутренний отступ",
  plasticShine: "Пластиковый блик",
  // Electric
  electricVoltage: "Напряжение",
  electricCurrent: "Сила тока",
  electricFrequency: "Частота",
  electricStatic: "Статика",
  electricArcs: "Количество дуг",
  electricTraces: "Дорожки PCB",
  electricNeon: "Неоновое свечение",
  electricOverload: "Перегрузка",
  // Letter / cell edit
  letterX: "Сдвиг буквы по X",
  letterY: "Сдвиг буквы по Y",
  letterScale: "Масштаб буквы",
  letterRotate: "Поворот буквы",
  letterWave: "Локальная волна",
  letterTwist: "Локальный твист",
  letterPinch: "Локальное сжатие",
  glyphPointX: "X точки управления глифом",
  glyphPointY: "Y точки управления глифом",
  cellX: "Сдвиг ячейки по X",
  cellY: "Сдвиг ячейки по Y",
  cellScale: "Масштаб ячейки",
  cellTwist: "Твист ячейки",
  cellBulge: "Пузырь ячейки",
  // Brush
  brushSize: "Размер кисти",
  brushStrength: "Сила кисти",
  pinRadius: "Радиус freeze-пина",
  pinStrength: "Сила freeze-пина",
  // Motion
  motionAmount: "Сила анимации",
  motionWave: "Волна анимации",
  motionTwist: "Твист анимации",
  motionDrift: "Дрейф анимации",
  motionEcho: "Эхо-проходы",
  motionBlur: "Размытие движения",
  motionPosterize: "Постеризация времени",
  motionStrobe: "Стробоскоп",
  motionScan: "Сканирование",
  motionNoise: "Шум",
  motionZoom: "Зум",
  motionRotate: "Поворот в motion",
  motionPhaseShift: "Сдвиг фазы",
  motionCells: "Движение клеток",
  motionFps: "FPS воспроизведения",
  motionDuration: "Длительность цикла",
  motionSpeed: "Скорость воспроизведения",
  keyframeBlend: "Микс A↔B (0 = A, 100 = B)",
  keyframeStagger: "Задержка между слоями текста, цвета, FX и motion при переходе",
  keyframeImpact: "Сила вспышки/разрыва в середине перехода",
  keyframeHold: "Удержание крайних состояний A/B при auto-cycle",
  // 3D
  threeDepth: "3D глубина",
  threeBend: "3D изгиб",
  threeSkew: "3D скос",
  threeRotateX: "Поворот вокруг X",
  threeRotateY: "Поворот вокруг Y",
  threeRotateZ: "Поворот вокруг Z",
  threeZoom: "3D зум",
  threePerspective: "Сила перспективы",
  threeExtrude: "3D экструзия",
  threeRelief: "3D рельеф",
  threeLight: "Свет",
};

function applyControlTooltips() {
  Object.entries(CONTROL_TOOLTIPS).forEach(([id, text]) => {
    const el = controls[id];
    if (!el) return;
    const label = el.closest("label");
    if (label && !label.title) label.title = text;
    if (!el.title) el.title = text;
  });
}

// One-time contextual hints (stored as a single bitmap in localStorage).
const HINT_FLAGS_KEY = "electro.hintsSeen.v1";
function loadHintFlags() {
  try { return JSON.parse(window.localStorage.getItem(HINT_FLAGS_KEY) || "{}"); }
  catch (e) { return {}; }
}
function markHintSeen(key) {
  const flags = loadHintFlags();
  flags[key] = true;
  try { window.localStorage.setItem(HINT_FLAGS_KEY, JSON.stringify(flags)); } catch (e) {}
}
function firstTimeHint(key, message, options = {}) {
  const flags = loadHintFlags();
  if (flags[key]) return;
  markHintSeen(key);
  toast(message, { variant: "info", ttl: options.ttl ?? 5000, ...options });
}

const toastHost = document.querySelector("#toastHost");
function toast(message, options = {}) {
  if (!toastHost) return;
  const { variant = "info", ttl = 2400, action = null, onAction = null } = options;
  const el = document.createElement("div");
  el.className = `toast ${variant}`;
  const span = document.createElement("span");
  span.textContent = message;
  el.appendChild(span);
  let btn = null;
  if (action && onAction) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-action";
    btn.textContent = action;
    btn.addEventListener("click", () => {
      try { onAction(); } catch (e) { console.warn("toast action", e); }
      dismiss();
    });
    el.appendChild(btn);
  }
  toastHost.appendChild(el);
  let dismissed = false;
  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    el.classList.add("exit");
    setTimeout(() => el.remove(), 220);
  };
  const timer = setTimeout(dismiss, ttl);
  el.addEventListener("click", (e) => {
    if (e.target === btn) return;
    clearTimeout(timer);
    dismiss();
  });
  return dismiss;
}

function updateOutputs() {
  rangeIds.forEach((id) => {
    const output = document.querySelector(`output[for="${id}"]`);
    if (output) output.value = controls[id].value;
    const number = document.querySelector(`input[data-range-number="${id}"]`);
    if (number && number !== document.activeElement) number.value = controls[id].value;
  });
  syncCameraUI();
}

function upgradeRangeOutputs() {
  rangeIds.forEach((id) => {
    const range = controls[id];
    const output = document.querySelector(`output[for="${id}"]`);
    if (!range || !output || document.querySelector(`input[data-range-number="${id}"]`)) return;
    const number = document.createElement("input");
    number.type = "text";
    number.inputMode = "decimal";
    number.className = "range-number";
    number.dataset.rangeNumber = id;
    number.value = range.value;
    number.min = range.min;
    number.max = range.max;
    number.step = range.step || "1";
    number.setAttribute("aria-label", `${id} value`);
    number.addEventListener("input", () => {
      const min = Number(range.min);
      const max = Number(range.max);
      const raw = Number(number.value);
      if (!Number.isFinite(raw)) return;
      const value = Math.min(max, Math.max(min, raw));
      range.value = String(value);
      queueRender();
    });
    number.addEventListener("change", () => {
      const min = Number(range.min);
      const max = Number(range.max);
      const raw = Number(number.value);
      const value = Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : Number(range.defaultValue || 0);
      range.value = String(value);
      number.value = range.value;
      updateOutputs();
      queueRender();
    });
    output.replaceWith(number);
  });
}

function textLetters() {
  return [...(controls.textInput.value || "type").replace(/\r/g, "").replace(/\n/g, "")];
}

function normalizeGlyphPoints(points = {}) {
  const legacy = {
    left: points.left || points.tl || points.bl,
    top: points.top || points.tl || points.tr,
    right: points.right || points.tr || points.br,
    bottom: points.bottom || points.bl || points.br,
    center: points.center,
    inner: points.inner,
  };
  return glyphPointIds.reduce((result, id) => {
    result[id] = {
      x: Number(legacy[id]?.x || 0),
      y: Number(legacy[id]?.y || 0),
    };
    return result;
  }, {});
}

function isDefaultGlyphPoints(points = {}) {
  return glyphPointIds.every((id) => Number(points[id]?.x || 0) === 0 && Number(points[id]?.y || 0) === 0);
}

function isDefaultLetterEdit(edit) {
  return (
    Object.entries(defaultLetterEdit).every(([key, value]) => Number(edit[key]) === value) &&
    isDefaultGlyphPoints(edit.points)
  );
}

function normalizeLetterEdit(edit = {}) {
  return { ...defaultLetterEdit, ...edit, points: normalizeGlyphPoints(edit.points) };
}

function applyLetterStagger(mode = "loose") {
  const letters = textLetters();
  const securityPattern = [-42, -10, -30, 18, -4, 34, -24, 12, -18, 28, -8, -34];
  const loosePattern = [-28, 18, -16, 30, -34, 8, 26, -22, 14, -10];
  const pattern = mode === "security" ? securityPattern : loosePattern;
  state.letterEdits = {};

  letters.forEach((letter, index) => {
    if (letter === " ") return;
    const s = index % 2 ? -1 : 1;
    const y = pattern[index % pattern.length];
    const x = mode === "security" ? s * (8 + (index % 3) * 9) : s * (12 + (index % 4) * 7);
    const scale = mode === "security" ? 84 + ((index * 17) % 46) : 78 + ((index * 23) % 58);
    const rotate = mode === "security" ? s * (4 + (index % 5) * 4) : s * (8 + (index % 6) * 6);
    const sidePull = mode === "security" ? 22 + (index % 4) * 9 : 14 + (index % 5) * 8;
    state.letterEdits[index] = {
      x,
      y,
      scale,
      rotate,
      wave: s * (18 + (index % 5) * 10),
      twist: s * (24 + (index % 6) * 11),
      pinch: mode === "security" ? 18 - (index % 4) * 14 : -22 + (index % 5) * 13,
      points: normalizeGlyphPoints({
        left: { x: -sidePull * s, y: s * 6 },
        right: { x: sidePull * 0.8 * s, y: -s * 8 },
        top: { x: s * 10, y: -Math.abs(sidePull) },
        bottom: { x: -s * 8, y: Math.abs(sidePull) * 0.7 },
        inner: { x: -s * sidePull * 0.45, y: sidePull * 0.35 },
      }),
    };
  });

  state.toggles.letters = true;
  state.selectedLetter = Math.min(state.selectedLetter, Math.max(0, letters.length - 1));
  syncToggleButtons();
  syncLetterStrip(true);
  syncLetterControls();
  baseTextSignature = "";
  tintCache.clear();
  queueRender();
}

function getSelectedLetterEdit() {
  const edit = normalizeLetterEdit(state.letterEdits[state.selectedLetter]);
  return edit;
}

function setSelectedLetterEditFromControls() {
  const previous = getSelectedLetterEdit();
  const edit = {
    x: num("letterX"),
    y: num("letterY"),
    scale: num("letterScale"),
    rotate: num("letterRotate"),
    wave: num("letterWave"),
    twist: num("letterTwist"),
    pinch: num("letterPinch"),
    points: previous.points,
  };

  if (isDefaultLetterEdit(edit)) {
    delete state.letterEdits[state.selectedLetter];
  } else {
    state.letterEdits[state.selectedLetter] = edit;
  }

  syncLetterStrip();
}

function selectedGlyphPoint() {
  const edit = getSelectedLetterEdit();
  return edit.points[state.selectedPoint] || { x: 0, y: 0 };
}

function setSelectedGlyphPointFromControls() {
  const edit = getSelectedLetterEdit();
  edit.points[state.selectedPoint] = {
    x: num("glyphPointX"),
    y: num("glyphPointY"),
  };

  if (isDefaultLetterEdit(edit)) {
    delete state.letterEdits[state.selectedLetter];
  } else {
    state.letterEdits[state.selectedLetter] = edit;
  }

  syncLetterStrip();
}

function syncGlyphPointControls() {
  const point = selectedGlyphPoint();
  controls.glyphPointX.value = point.x;
  controls.glyphPointY.value = point.y;
  document.querySelectorAll("#glyphPointGrid button").forEach((button) => {
    button.classList.toggle("active", button.dataset.point === state.selectedPoint);
  });
  updateOutputs();
}

function syncLetterControls() {
  const edit = getSelectedLetterEdit();
  controls.letterX.value = edit.x;
  controls.letterY.value = edit.y;
  controls.letterScale.value = edit.scale;
  controls.letterRotate.value = edit.rotate;
  controls.letterWave.value = edit.wave;
  controls.letterTwist.value = edit.twist;
  controls.letterPinch.value = edit.pinch;
  syncGlyphPointControls();
  const letters = textLetters();
  const current = letters[state.selectedLetter] || "";
  const label = current === " " ? "space" : current || "none";
  document.querySelector("#letterReadout").textContent = `${state.selectedLetter + 1} / ${Math.max(letters.length, 1)} · ${label}`;
  updateOutputs();
}

function syncLetterStrip(force = false) {
  const strip = document.querySelector("#letterStrip");
  const letters = textLetters();
  const signature = letters.join("\u0001");

  if (state.selectedLetter >= letters.length) {
    state.selectedLetter = Math.max(0, letters.length - 1);
  }

  if (force || signature !== letterSignature) {
    letterSignature = signature;
    strip.innerHTML = "";
    letters.forEach((letter, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "letter-chip";
      button.dataset.index = String(index);
      button.textContent = letter === " " ? "sp" : letter;
      button.title = letter === " " ? `Буква ${index + 1}: пробел` : `Буква ${index + 1}: ${letter}`;
      strip.append(button);
    });
  }

  strip.querySelectorAll(".letter-chip").forEach((button) => {
    const index = Number(button.dataset.index);
    button.classList.toggle("active", index === state.selectedLetter);
    button.classList.toggle("edited", Boolean(state.letterEdits[index]));
  });
}

function cellKey(col = state.selectedCell.col, row = state.selectedCell.row) {
  return `${col}:${row}`;
}

function renderLetterEdits(settings = {}) {
  return settings.letterEditsOverride || state.letterEdits;
}

function renderCellEdits(settings = {}) {
  return settings.cellEditsOverride || state.cellEdits;
}

function renderBrushStrokes(settings = {}) {
  return settings.brushStrokesOverride || state.brushStrokes;
}

function renderPins(settings = {}) {
  return settings.pinsOverride || state.pins;
}

function normalizeCellEdit(edit = {}) {
  return { ...defaultCellEdit, ...edit };
}

function isDefaultCellEdit(edit) {
  return Object.entries(defaultCellEdit).every(([key, value]) => Number(edit[key]) === value);
}

function selectedCellEdit() {
  return normalizeCellEdit(state.cellEdits[cellKey()]);
}

function setSelectedCell(col, row) {
  state.selectedCell = {
    col: Math.min(CELL_COLS - 1, Math.max(0, col)),
    row: Math.min(CELL_ROWS - 1, Math.max(0, row)),
  };
  syncCellControls();
}

function setSelectedCellEdit(edit) {
  const key = cellKey();
  if (isDefaultCellEdit(edit)) {
    delete state.cellEdits[key];
  } else {
    state.cellEdits[key] = edit;
  }
}

function setSelectedCellEditFromControls() {
  setSelectedCellEdit({
    x: num("cellX"),
    y: num("cellY"),
    scale: num("cellScale"),
    twist: num("cellTwist"),
    bulge: num("cellBulge"),
  });
}

function syncCellControls() {
  const edit = selectedCellEdit();
  controls.cellX.value = edit.x;
  controls.cellY.value = edit.y;
  controls.cellScale.value = edit.scale;
  controls.cellTwist.value = edit.twist;
  controls.cellBulge.value = edit.bulge;
  document.querySelector("#cellReadout").textContent = `${state.selectedCell.row + 1}:${state.selectedCell.col + 1}`;
  syncCellMap();
  updateOutputs();
}

function syncCellMap() {
  const map = document.querySelector("#cellMap");
  if (!map) return;
  if (!map.children.length) {
    for (let row = 0; row < CELL_ROWS; row += 1) {
      for (let col = 0; col < CELL_COLS; col += 1) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.col = String(col);
        button.dataset.row = String(row);
        button.setAttribute("aria-label", `Cell ${row + 1}:${col + 1}`);
        map.append(button);
      }
    }
  }

  map.querySelectorAll("button").forEach((button) => {
    const col = Number(button.dataset.col);
    const row = Number(button.dataset.row);
    button.classList.toggle("active", col === state.selectedCell.col && row === state.selectedCell.row);
    button.classList.toggle("edited", Boolean(state.cellEdits[cellKey(col, row)]));
  });
}

function cellAtUV(u, v) {
  return {
    col: Math.min(CELL_COLS - 1, Math.max(0, Math.floor(u * CELL_COLS))),
    row: Math.min(CELL_ROWS - 1, Math.max(0, Math.floor(v * CELL_ROWS))),
  };
}

function applyCellEditToPoint(point, u, v, quad, settings) {
  const { col, row } = cellAtUV(u, v);
  const manual = normalizeCellEdit(renderCellEdits(settings)[cellKey(col, row)]);
  const audio = audioCellDelta(col, row, settings);
  if (isDefaultCellEdit(manual) && !audio.active) return point;
  const edit = {
    x: manual.x + audio.x,
    y: manual.y + audio.y,
    scale: Math.min(210, Math.max(35, manual.scale + audio.scale)),
    twist: manual.twist + audio.twist,
    bulge: manual.bulge + audio.bulge,
  };

  const centerU = (col + 0.5) / CELL_COLS;
  const centerV = (row + 0.5) / CELL_ROWS;
  const center = bilerp(quad, centerU, centerV);
  const localU = u * CELL_COLS - col - 0.5;
  const localV = v * CELL_ROWS - row - 0.5;
  const radial = Math.max(0, 1 - Math.hypot(localU * 2, localV * 2));
  const angle = (edit.twist * Math.PI) / 180;
  const scale = edit.scale / 100;
  const dx = (point.x - center.x) * scale;
  const dy = (point.y - center.y) * scale;

  return {
    x:
      center.x +
      Math.cos(angle) * dx -
      Math.sin(angle) * dy +
      edit.x +
      localU * edit.bulge * radial,
    y:
      center.y +
      Math.sin(angle) * dx +
      Math.cos(angle) * dy +
      edit.y +
      localV * edit.bulge * radial,
  };
}

function audioCellDelta(col, row, settings) {
  const amount = Number(settings.audioCellAmountLive || 0);
  const multi = settings.audioMulti || [];
  const shock = Number(settings.audioShock || 0);
  if (amount <= 0.001 && shock <= 0.001) return { active: false, x: 0, y: 0, scale: 0, twist: 0, bulge: 0 };

  const band = multi[(col + row * 2) % Math.max(1, multi.length)] || 0;
  const nextBand = multi[(col * 2 + row + 3) % Math.max(1, multi.length)] || band;
  const cx = (col + 0.5) / CELL_COLS - 0.5;
  const cy = (row + 0.5) / CELL_ROWS - 0.5;
  const beatPhase = Number(settings.audioBeatPhase || 0);
  const dist = Math.hypot(cx * 2, cy * 2);
  const ring = Math.exp(-Math.abs(dist - beatPhase * 1.55) * 4.2) * shock;
  const direction = (col + row) % 2 ? -1 : 1;
  const gain = amount * (0.35 + band * 1.2 + ring * 0.9);
  return {
    active: true,
    x: direction * (band - 0.18) * gain * 42 + cx * ring * 58,
    y: (nextBand - 0.16) * gain * 34 + cy * ring * 46,
    scale: ring * 34 + band * amount * 10,
    twist: direction * (nextBand * 74 + ring * 86) * amount,
    bulge: (band * 70 + ring * 110) * amount,
  };
}

function uvDistance(a, b) {
  const aspect = Math.max(0.3, canvas.clientWidth / Math.max(1, canvas.clientHeight));
  return Math.hypot((a.u - b.u) * aspect, a.v - b.v);
}

function smoothFalloff(distance, radius) {
  const t = clamp01(1 - distance / Math.max(0.001, radius));
  return t * t * (3 - 2 * t);
}

function applyBrushField(point, u, v, quad, settings) {
  const allStrokes = renderBrushStrokes(settings);
  if (!allStrokes.length) return point;
  let p = { ...point };
  const liveLimit = settings.motionQuality === "full" ? 90 : settings.motionQuality === "balanced" ? 42 : 18;
  const limit = state.motion.playing && !isExporting ? liveLimit : 360;
  const strokes = allStrokes.slice(-limit);

  strokes.forEach((stroke, index) => {
    const radius = Math.max(0.015, stroke.size / 100);
    const distance = uvDistance({ u, v }, stroke);
    const influence = smoothFalloff(distance, radius) * (stroke.strength / 100);
    if (influence <= 0.0001) return;

    const center = bilerp(quad, stroke.u, stroke.v);
    if (stroke.mode === "pull" || stroke.mode === "pinch") {
      const power = stroke.mode === "pinch" ? 0.28 : 0.16;
      p.x += (center.x - p.x) * influence * power;
      p.y += (center.y - p.y) * influence * power;
    } else if (stroke.mode === "charge") {
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      p.x += (dx / distance) * stroke.size * influence * 0.82;
      p.y += (dy / distance) * stroke.size * influence * 0.82;
    } else if (stroke.mode === "twirl") {
      const direction = stroke.dx + stroke.dy >= 0 ? 1 : -1;
      const angle = direction * influence * 0.72;
      const dx = p.x - center.x;
      const dy = p.y - center.y;
      p.x = center.x + Math.cos(angle) * dx - Math.sin(angle) * dy;
      p.y = center.y + Math.sin(angle) * dx + Math.cos(angle) * dy;
    } else if (stroke.mode === "jitter" || stroke.mode === "spark" || stroke.mode === "burn") {
      const seed = index * 19 + Math.floor(u * 43) * 7 + Math.floor(v * 31) * 11;
      const burnPull = stroke.mode === "burn" ? 0.18 : 0;
      const sparkBoost = stroke.mode === "spark" ? 3.4 : 2.2;
      p.x += (smoothNoise(seed) - 0.5) * stroke.size * influence * sparkBoost + (center.x - p.x) * influence * burnPull;
      p.y += (smoothNoise(seed + 9) - 0.5) * stroke.size * influence * sparkBoost + (center.y - p.y) * influence * burnPull;
    } else {
      const smear = stroke.mode === "smear" ? 1.75 : 1;
      p.x += stroke.dx * influence * smear;
      p.y += stroke.dy * influence * smear;
    }
  });

  return p;
}

function applyPinField(point, u, v, quad, settings = {}) {
  const pins = renderPins(settings);
  if (!pins.length) return point;
  let p = { ...point };
  const base = bilerp(quad, u, v);

  pins.forEach((pin) => {
    const radius = Math.max(0.015, pin.radius / 100);
    const influence = smoothFalloff(uvDistance({ u, v }, pin), radius) * (pin.strength / 100);
    if (influence <= 0.0001) return;
    p.x = lerpValue(p.x, base.x, influence);
    p.y = lerpValue(p.y, base.y, influence);
  });

  return p;
}

function canvasPresetSize(mode) {
  if (mode === "hd") return { width: 1280, height: 720 };
  if (mode === "fullhd") return { width: 1920, height: 1080 };
  if (mode === "square") return { width: 1080, height: 1080 };
  if (mode === "story") return { width: 1080, height: 1920 };
  if (mode === "poster") return { width: 1600, height: 2200 };
  if (mode === "custom") {
    return {
      width: Math.min(3840, Math.max(320, Math.round(Number(controls.canvasWidth.value) || 1148))),
      height: Math.min(3840, Math.max(240, Math.round(Number(controls.canvasHeight.value) || 720))),
    };
  }
  return null;
}

function syncCanvasSizeFields() {
  if (!controls.canvasSizeMode || !controls.canvasWidth || !controls.canvasHeight) return;
  const preset = canvasPresetSize(controls.canvasSizeMode.value);
  if (preset && controls.canvasSizeMode.value !== "custom") {
    controls.canvasWidth.value = preset.width;
    controls.canvasHeight.value = preset.height;
  } else if (!preset) {
    const rect = stage.getBoundingClientRect();
    controls.canvasWidth.value = Math.max(320, Math.round(rect.width));
    controls.canvasHeight.value = Math.max(240, Math.round(rect.height));
  }
  syncPhotoCanvasFields();
}

function syncPhotoCanvasFields() {
  if (!controls.photoCanvasSizeMode || !controls.photoCanvasWidth || !controls.photoCanvasHeight) return;
  controls.photoCanvasSizeMode.value = controls.canvasSizeMode?.value || "fit";
  controls.photoCanvasWidth.value = controls.canvasWidth?.value || "";
  controls.photoCanvasHeight.value = controls.canvasHeight?.value || "";
}

function applyCanvasPreset(mode = "fit") {
  controls.canvasSizeMode.value = mode;
  syncCanvasSizeFields();
  resizeCanvas();
  syncPhotoCanvasFields();
  setStatus(`canvas: ${controls.canvasWidth.value} x ${controls.canvasHeight.value}`);
}

function applyCustomCanvasSize(widthValue, heightValue) {
  const width = Math.min(3840, Math.max(320, Math.round(Number(widthValue) || 1280)));
  const height = Math.min(3840, Math.max(240, Math.round(Number(heightValue) || 720)));
  controls.canvasSizeMode.value = "custom";
  controls.canvasWidth.value = String(width);
  controls.canvasHeight.value = String(height);
  if (controls.photoCanvasSizeMode) controls.photoCanvasSizeMode.value = "custom";
  if (controls.photoCanvasWidth) controls.photoCanvasWidth.value = String(width);
  if (controls.photoCanvasHeight) controls.photoCanvasHeight.value = String(height);
  resizeCanvas();
  syncPhotoCanvasFields();
  setStatus(`canvas: ${width} x ${height}`);
}

function applyCustomCanvasSizeDraft(widthValue, heightValue) {
  controls.canvasSizeMode.value = "custom";
  controls.canvasWidth.value = String(widthValue || "");
  controls.canvasHeight.value = String(heightValue || "");
  if (controls.photoCanvasSizeMode) controls.photoCanvasSizeMode.value = "custom";
  if (controls.photoCanvasWidth) controls.photoCanvasWidth.value = String(widthValue || "");
  if (controls.photoCanvasHeight) controls.photoCanvasHeight.value = String(heightValue || "");
  resizeCanvas();
  syncPhotoCanvasFields();
}

function resizeCanvas() {
  const preset = canvasPresetSize(controls.canvasSizeMode?.value || "fit");
  const fixed = Boolean(preset);
  stage.classList.toggle("fixed-canvas", fixed);
  stage.parentElement?.classList.toggle("fixed-canvas", fixed);
  if (fixed) {
    stage.style.width = `${preset.width}px`;
    stage.style.height = `${preset.height}px`;
  } else {
    stage.style.width = "";
    stage.style.height = "";
  }

  const rect = fixed ? { width: preset.width, height: preset.height } : stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(fixed ? 320 : 360, Math.floor(rect.width));
  const height = Math.max(fixed ? 240 : 300, Math.floor(rect.height));
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  graphicLayerCache.clear();
  queueRender();
}

function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  const run = () => {
    if (!renderQueued) return;
    renderQueued = false;
    if (renderFallback) {
      clearTimeout(renderFallback);
      renderFallback = 0;
    }
    render();
  };
  renderFallback = window.setTimeout(run, 32);
  requestAnimationFrame(run);
}

function fontString(settings) {
  const italic = settings.italic ? "italic" : "normal";
  return `${italic} ${settings.fontWeight} ${settings.fontSize}px "${settings.fontFamily}", sans-serif`;
}

function measureTrackedLine(text, settings) {
  offCtx.font = fontString(settings);
  const chars = [...text];
  return chars.reduce((sum, char, index) => {
    const advance = offCtx.measureText(char).width;
    return sum + advance + (index < chars.length - 1 ? settings.tracking : 0);
  }, 0);
}

function baseTextKey(settings) {
  return JSON.stringify({
    blockMode: settings.blockMode,
    blockText: settings.blockMode ? settings.blockText : null,
    text: settings.text,
    fontFamily: settings.fontFamily,
    fontSize: settings.fontSize,
    fontWeight: settings.fontWeight,
    tracking: settings.tracking,
    italic: settings.italic,
    charMode: settings.charMode,
    charLetterStagger: settings.charLetterStagger,
    charWidthFlux: settings.charWidthFlux,
    charEdgePull: settings.charEdgePull,
    charCoreLock: settings.charCoreLock,
    charSignalTear: settings.charSignalTear,
    charGlyphTension: settings.charGlyphTension,
    charBaselineDrift: settings.charBaselineDrift,
    charCounterPull: settings.charCounterPull,
    charEdgeRipple: settings.charEdgeRipple,
    charStemStretch: settings.charStemStretch,
    charPhase: settings.charPhase,
    charFragment: settings.charFragment,
    charGravity: settings.charGravity,
    charContourInflate: settings.charContourInflate,
    charTerminalDrag: settings.charTerminalDrag,
    charCounterTwist: settings.charCounterTwist,
    charLetterRotate: settings.charLetterRotate,
    charStepQuantize: settings.charStepQuantize,
    charRouteBend: settings.charRouteBend,
    charImpulseAngle: settings.charImpulseAngle,
    charInkSpread: settings.charInkSpread,
    letterEdits: renderLetterEdits(settings),
    audioGlyphKey: settings.audioGlyphKey || "",
  });
}

function createGlyphCanvas(char, advance, settings) {
  const pad = Math.max(34, settings.fontSize * 0.46);
  const glyph = document.createElement("canvas");
  glyph.width = Math.ceil(Math.max(advance + pad * 2, settings.fontSize * 0.75));
  glyph.height = Math.ceil(settings.fontSize * 1.75);
  const glyphCtx = glyph.getContext("2d");
  glyphCtx.clearRect(0, 0, glyph.width, glyph.height);
  glyphCtx.fillStyle = "#000";
  glyphCtx.textBaseline = "middle";
  glyphCtx.textAlign = "left";
  glyphCtx.font = fontString(settings);
  glyphCtx.save();
  glyphCtx.translate(pad, glyph.height / 2);
  glyphCtx.transform(1, 0, Math.tan((settings.italic * Math.PI) / 180), 1, 0, 0);
  glyphCtx.fillText(char, 0, 0);
  glyphCtx.restore();
  return { canvas: glyph, pad };
}

function fillMissingEdges(values, fallback) {
  let last = fallback;
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] === null) values[i] = last;
    else last = values[i];
  }
  last = fallback;
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (values[i] === null) values[i] = last;
    else last = values[i];
  }
  return values;
}

function analyzeGlyphEdges(glyph) {
  const glyphCtx = glyph.getContext("2d", { willReadFrequently: true });
  const { width, height } = glyph;
  const data = glyphCtx.getImageData(0, 0, width, height).data;
  const left = Array(height).fill(null);
  const right = Array(height).fill(null);
  const top = Array(width).fill(null);
  const bottom = Array(width).fill(null);
  let minX = width;
  let maxX = 0;
  let minY = height;
  let maxY = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha < 18) continue;
      if (left[y] === null || x < left[y]) left[y] = x;
      if (right[y] === null || x > right[y]) right[y] = x;
      if (top[x] === null || y < top[x]) top[x] = y;
      if (bottom[x] === null || y > bottom[x]) bottom[x] = y;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }

  if (minX > maxX || minY > maxY) {
    minX = 0;
    maxX = width;
    minY = 0;
    maxY = height;
  }

  return {
    width,
    height,
    left: fillMissingEdges(left, minX),
    right: fillMissingEdges(right, maxX),
    top: fillMissingEdges(top, minY),
    bottom: fillMissingEdges(bottom, maxY),
    box: { minX, maxX, minY, maxY },
  };
}

function edgeInfluence(distance, radius) {
  return smoothFalloff(Math.abs(distance), radius);
}

function applyGlyphShapeHandles(x, y, u, v, bounds, edit, edgeInfo, settings = null) {
  if (!edgeInfo) return { x, y };
  const row = Math.min(edgeInfo.height - 1, Math.max(0, Math.round(v * (edgeInfo.height - 1))));
  const col = Math.min(edgeInfo.width - 1, Math.max(0, Math.round(u * (edgeInfo.width - 1))));
  const leftU = edgeInfo.left[row] / edgeInfo.width;
  const rightU = edgeInfo.right[row] / edgeInfo.width;
  const topV = edgeInfo.top[col] / edgeInfo.height;
  const bottomV = edgeInfo.bottom[col] / edgeInfo.height;
  const box = edgeInfo.box;
  const glyphCenterU = ((box.minX + box.maxX) / 2) / edgeInfo.width;
  const glyphCenterV = ((box.minY + box.maxY) / 2) / edgeInfo.height;
  const sideRadius = 0.16;
  const verticalGate = edgeInfluence(v - glyphCenterV, 0.7);
  const horizontalGate = edgeInfluence(u - glyphCenterU, 0.7);
  const leftInf = edgeInfluence(u - leftU, sideRadius) * verticalGate;
  const rightInf = edgeInfluence(u - rightU, sideRadius) * verticalGate;
  const topInf = edgeInfluence(v - topV, sideRadius) * horizontalGate;
  const bottomInf = edgeInfluence(v - bottomV, sideRadius) * horizontalGate;
  const centerInf = Math.max(0, 1 - Math.hypot((u - glyphCenterU) * 2.15, (v - glyphCenterV) * 2.15));
  const edgeInf = Math.max(leftInf, rightInf, topInf, bottomInf);
  const innerInf = Math.max(0, centerInf - edgeInf * 0.45);
  const points = edit.points;
  const offset = {
    x:
      points.left.x * leftInf +
      points.right.x * rightInf +
      points.top.x * topInf +
      points.bottom.x * bottomInf +
      points.center.x * centerInf +
      points.inner.x * innerInf,
    y:
      points.left.y * leftInf +
      points.right.y * rightInf +
      points.top.y * topInf +
      points.bottom.y * bottomInf +
      points.center.y * centerInf +
      points.inner.y * innerInf,
  };

  let nextX = x + offset.x;
  let nextY = y + offset.y;
  const edgeRipple = Number(settings?.charEdgeRipple || 0);
  if (edgeRipple > 0 && edgeInf > 0.001) {
    const phase = Number(settings?.charPhase || 0) / 360;
    const wave = Math.sin((u * 7.2 + v * 4.4 + phase * 2.8) * Math.PI * 2);
    const wobble = wave * edgeRipple * edgeInf * (0.08 + Math.abs(edgeInf) * 0.16);
    const normalX = (rightInf - leftInf) || (u - glyphCenterU);
    const normalY = (bottomInf - topInf) || (v - glyphCenterV);
    const norm = Math.max(0.08, Math.hypot(normalX, normalY));
    nextX += (normalX / norm) * wobble;
    nextY += (normalY / norm) * wobble;
  }

  const impulseAngle = (Number(settings?.charImpulseAngle || 0) * Math.PI) / 180;
  const dirX = Math.cos(impulseAngle);
  const dirY = Math.sin(impulseAngle);
  const normalX = (rightInf - leftInf) || (u - glyphCenterU);
  const normalY = (bottomInf - topInf) || (v - glyphCenterV);
  const normalLength = Math.max(0.08, Math.hypot(normalX, normalY));
  const unitX = normalX / normalLength;
  const unitY = normalY / normalLength;
  const contourInflate = Number(settings?.charContourInflate || 0);
  const inkSpread = Number(settings?.charInkSpread || 0);
  if ((contourInflate || inkSpread) && edgeInf > 0.001) {
    const spread = (contourInflate * 0.24 + inkSpread * 0.18) * edgeInf;
    nextX += unitX * spread + dirX * inkSpread * edgeInf * 0.045;
    nextY += unitY * spread + dirY * inkSpread * edgeInf * 0.045;
  }

  const terminalDrag = Number(settings?.charTerminalDrag || 0);
  if (terminalDrag) {
    const terminalInf = Math.max(leftInf, rightInf, topInf, bottomInf);
    nextX += (dirX * terminalInf + (rightInf - leftInf) * 0.65) * terminalDrag * 0.22;
    nextY += (dirY * terminalInf + (bottomInf - topInf) * 0.65) * terminalDrag * 0.22;
  }

  const counterTwist = Number(settings?.charCounterTwist || 0);
  if (counterTwist && innerInf > 0.001) {
    const centerX = bounds.x + glyphCenterU * bounds.w;
    const centerY = bounds.y + glyphCenterV * bounds.h;
    const angle = (counterTwist * Math.PI / 180) * innerInf * 0.42;
    const dx = nextX - centerX;
    const dy = nextY - centerY;
    nextX = centerX + Math.cos(angle) * dx - Math.sin(angle) * dy;
    nextY = centerY + Math.sin(angle) * dx + Math.cos(angle) * dy;
  }

  return { x: nextX, y: nextY };
}

function mapGlyphPoint(u, v, bounds, edit, seed, edgeInfo = null, settings = null) {
  const cx = bounds.x + bounds.w / 2;
  const cy = bounds.y + bounds.h / 2;
  const centeredX = u - 0.5;
  const centeredY = v - 0.5;
  let x = bounds.x + u * bounds.w;
  let y = bounds.y + v * bounds.h;

  y += Math.sin((u * 2.1 + seed * 0.13) * Math.PI * 2) * edit.wave * (0.25 + Math.abs(centeredY));
  x += centeredY * edit.twist * 0.62;
  y += centeredX * centeredY * edit.twist * 0.8;

  const radial = Math.max(0, 1 - Math.hypot(centeredX * 2, centeredY * 2));
  x += centeredX * edit.pinch * radial * -0.9;
  y += centeredY * edit.pinch * radial * -0.65;

  const fragment = Number(settings?.charFragment || 0);
  if (fragment > 0) {
    const phase = Number(settings?.charPhase || 0) / 360;
    const cellX = Math.floor(u * (5 + fragment / 28));
    const cellY = Math.floor(v * (4 + fragment / 34));
    const gate = smoothNoise(cellX * 17.1 + cellY * 29.7 + seed * 5.3 + Math.floor(phase * 9)) - 0.5;
    x += gate * fragment * (0.12 + Math.abs(centeredY) * 0.18);
    y += (smoothNoise(cellX * 11.6 + cellY * 7.8 + seed) - 0.5) * fragment * 0.08;
  }

  const gravity = Number(settings?.charGravity || 0);
  if (gravity) {
    const weight = gravity > 0 ? Math.pow(v, 1.45) : Math.pow(1 - v, 1.45);
    y += weight * gravity * 0.18;
    x += Math.sin((u * 3.5 + seed * 0.11) * Math.PI * 2) * Math.abs(gravity) * weight * 0.035;
  }

  const routeBend = Number(settings?.charRouteBend || 0);
  if (routeBend) {
    const phase = Number(settings?.charPhase || 0) / 360;
    const route = Math.sin((u * 1.7 + phase) * Math.PI * 2) * Math.cos((v - 0.5) * Math.PI);
    x += centeredY * routeBend * 0.18 + Math.cos((v * 2.2 + phase) * Math.PI * 2) * routeBend * 0.045;
    y += route * routeBend * 0.2;
  }

  const stepQuantize = Number(settings?.charStepQuantize || 0);
  if (stepQuantize > 0) {
    const mix = clamp01(stepQuantize / 180);
    const grid = Math.max(4, settings.fontSize * (0.28 - mix * 0.18));
    const localX = x - bounds.x;
    const localY = y - bounds.y;
    const snappedX = bounds.x + Math.round(localX / grid) * grid;
    const snappedY = bounds.y + Math.round(localY / (grid * 0.72)) * grid * 0.72;
    x = lerpValue(x, snappedX, mix * 0.72);
    y = lerpValue(y, snappedY, mix * 0.62);
  }

  const shaped = applyGlyphShapeHandles(x, y, u, v, bounds, edit, edgeInfo, settings);
  x = shaped.x;
  y = shaped.y;

  const scale = edit.scale / 100;
  const angle = (edit.rotate * Math.PI) / 180;
  const dx = (x - cx) * scale;
  const dy = (y - cy) * scale;
  return {
    x: cx + Math.cos(angle) * dx - Math.sin(angle) * dy,
    y: cy + Math.sin(angle) * dx + Math.cos(angle) * dy,
  };
}

function mergeGlyphPointDelta(points, deltaPoints = {}) {
  const result = normalizeGlyphPoints(points);
  glyphPointIds.forEach((id) => {
    if (!deltaPoints[id]) return;
    result[id] = {
      x: (result[id]?.x || 0) + (Number(deltaPoints[id].x) || 0),
      y: (result[id]?.y || 0) + (Number(deltaPoints[id].y) || 0),
    };
  });
  return result;
}

function characterEditDelta(letterIndex, settings) {
  const mode = settings.charMode || "off";
  const stagger = Number(settings.charLetterStagger || 0);
  const widthFlux = Number(settings.charWidthFlux || 0);
  const edgePullRaw = Number(settings.charEdgePull || 0);
  const tensionRaw = Number(settings.charGlyphTension || 0);
  const baseline = Number(settings.charBaselineDrift || 0);
  const counter = Number(settings.charCounterPull || 0);
  const stem = Number(settings.charStemStretch || 0);
  const phase = Number(settings.charPhase || 0) / 360;
  const gravity = Number(settings.charGravity || 0);
  const contourInflate = Number(settings.charContourInflate || 0);
  const terminalDrag = Number(settings.charTerminalDrag || 0);
  const counterTwist = Number(settings.charCounterTwist || 0);
  const letterRotate = Number(settings.charLetterRotate || 0);
  const stepQuantize = Number(settings.charStepQuantize || 0);
  const routeBend = Number(settings.charRouteBend || 0);
  const inkSpread = Number(settings.charInkSpread || 0);
  if (
    mode === "off" &&
    stagger === 0 &&
    widthFlux === 0 &&
    edgePullRaw === 0 &&
    tensionRaw === 0 &&
    baseline === 0 &&
    counter === 0 &&
    stem === 0 &&
    gravity === 0 &&
    contourInflate === 0 &&
    terminalDrag === 0 &&
    counterTwist === 0 &&
    letterRotate === 0 &&
    stepQuantize === 0 &&
    routeBend === 0 &&
    inkSpread === 0
  ) return null;

  const alt = letterIndex % 2 ? -1 : 1;
  const letterCount = Math.max(1, textLetters().length);
  const indexCenter = letterIndex - (letterCount - 1) / 2;
  const pattern = [-0.9, 0.35, -0.62, 0.92, -0.18, 0.7, -0.48, 0.22, -0.76, 0.58];
  const step = pattern[(letterIndex + Math.round(phase * pattern.length)) % pattern.length];
  const n = smoothNoise(letterIndex * 12.731 + 4.2 + phase * 31) - 0.5;
  const n2 = smoothNoise(letterIndex * 7.19 + 18.4 + phase * 23) - 0.5;
  const modeBoost = {
    securitypulse: 1.18,
    edgepull: 1.32,
    signalstairs: 1.08,
    typequake: 1.42,
    liquidsides: 1.22,
    electricbody: 1.28,
  }[mode] || 1;
  const delta = {
    x: 0,
    y: step * stagger * 0.42 * modeBoost + baseline * indexCenter * 0.04,
    scale: n * widthFlux * 0.55,
    rotate: alt * stagger * 0.055 + n2 * widthFlux * 0.06 + (alt * letterRotate * 0.22 + step * letterRotate * 0.08),
    wave: n * tensionRaw * 0.24,
    twist: alt * tensionRaw * 0.22 + routeBend * 0.08,
    pinch: -edgePullRaw * 0.12 + n2 * tensionRaw * 0.1 - contourInflate * 0.06 - inkSpread * 0.04,
    points: normalizeGlyphPoints(),
  };

  let edgePull = edgePullRaw * modeBoost + contourInflate * 0.42 + inkSpread * 0.34;
  let tension = tensionRaw + counterTwist * 0.14;
  let stemPull = stem + terminalDrag * 0.18;
  if (mode === "securitypulse") {
    delta.x += alt * stagger * 0.16;
    delta.y += [-18, 8, -10, 20, -5, 16, -14, 6][letterIndex % 8] * (stagger / 100);
    delta.scale += [-10, 8, -4, 12, -12, 5][letterIndex % 6] * (widthFlux / 100);
    edgePull += alt * 18 + step * 24;
    tension += alt * 34;
  } else if (mode === "edgepull") {
    edgePull *= 1.45;
    delta.scale += Math.abs(edgePullRaw) * 0.08;
    delta.pinch -= edgePullRaw * 0.16;
    stemPull += Math.abs(edgePullRaw) * 0.18;
  } else if (mode === "signalstairs") {
    const band = letterIndex % 4;
    delta.x += (band === 0 ? -1 : band === 1 ? 0.55 : band === 2 ? -0.35 : 0.95) * stagger * 0.34;
    delta.y += (band - 1.5) * stagger * 0.24;
    delta.rotate += alt * 2.5 * (stagger / 100);
    tension += (band - 1.5) * 18;
  } else if (mode === "typequake") {
    delta.x += n * stagger * 0.72;
    delta.y += n2 * stagger * 0.68;
    delta.rotate += n * 18 * (stagger / 120);
    delta.wave += alt * stagger * 0.18;
    edgePull += n * 54;
  } else if (mode === "liquidsides") {
    edgePull += Math.sin(letterIndex * 1.7) * 44;
    delta.wave += 16 * alt * (stagger / 100);
    delta.pinch += 34 * (widthFlux / 120);
    tension += Math.cos(letterIndex * 1.23) * 42;
    stemPull += Math.sin(letterIndex * 1.1 + phase * Math.PI * 2) * 34;
  } else if (mode === "electricbody") {
    delta.x += alt * widthFlux * 0.12;
    delta.wave += 26 * alt * (tensionRaw / 100);
    delta.twist += n * 38;
    edgePull += alt * 24 + n * 46;
    tension += alt * 28;
  }

  const side = edgePull * 0.42;
  const vertical = Math.abs(edgePull) * 0.16 + tension * 0.18 + stemPull * 0.26;
  const twistPull = tension * 0.22;
  delta.points.left.x -= side;
  delta.points.right.x += side;
  delta.points.top.y -= vertical + Math.max(0, stemPull) * 0.18;
  delta.points.bottom.y += vertical * 0.9 + Math.max(0, stemPull) * 0.14;
  delta.points.top.x += stemPull * 0.06 * alt;
  delta.points.bottom.x -= stemPull * 0.05 * alt;
  delta.points.left.y += twistPull * 0.45 * alt;
  delta.points.right.y -= twistPull * 0.45 * alt;
  delta.points.top.x += twistPull * 0.34;
  delta.points.bottom.x -= twistPull * 0.3;
  delta.points.inner.x -= edgePull * 0.1 + counter * 0.32 + counterTwist * 0.08;
  delta.points.inner.y += tension * 0.12 + counter * 0.18 * alt - counterTwist * 0.06 * alt;
  delta.points.center.x += counter * 0.08;
  delta.points.center.y -= counter * 0.06;
  delta.points.center.x += n * widthFlux * 0.08 + Math.cos(phase * Math.PI * 2 + letterIndex) * routeBend * 0.06;
  delta.points.center.y += n2 * stagger * 0.08 + gravity * 0.04 + Math.sin(phase * Math.PI * 2 + letterIndex) * routeBend * 0.05;

  return delta;
}

function letterEditForRender(letterIndex, settings) {
  const edit = normalizeLetterEdit(renderLetterEdits(settings)[letterIndex]);
  const characterDelta = characterEditDelta(letterIndex, settings);
  if (characterDelta) {
    edit.x += characterDelta.x;
    edit.y += characterDelta.y;
    edit.scale = Math.min(210, Math.max(30, edit.scale + characterDelta.scale));
    edit.rotate += characterDelta.rotate;
    edit.wave += characterDelta.wave;
    edit.twist += characterDelta.twist;
    edit.pinch += characterDelta.pinch;
    edit.points = mergeGlyphPointDelta(edit.points, characterDelta.points);
  }
  const delta = settings.audioLetterDeltas?.[letterIndex];
  if (!delta) return edit;
  return {
    ...edit,
    x: edit.x + (Number(delta.x) || 0),
    y: edit.y + (Number(delta.y) || 0),
    scale: Math.min(190, Math.max(35, edit.scale + (Number(delta.scale) || 0))),
    rotate: edit.rotate + (Number(delta.rotate) || 0),
    wave: edit.wave + (Number(delta.wave) || 0),
    twist: edit.twist + (Number(delta.twist) || 0),
    pinch: edit.pinch + (Number(delta.pinch) || 0),
    points: mergeGlyphPointDelta(edit.points, delta.points),
  };
}

function drawGlyphToBase(char, x, centerY, advance, settings, letterIndex) {
  if (char === " ") return;

  const edit = letterEditForRender(letterIndex, settings);
  const { canvas: glyph, pad } = createGlyphCanvas(char, advance, settings);
  const bounds = {
    x: x - pad + edit.x,
    y: centerY - glyph.height / 2 + edit.y,
    w: glyph.width,
    h: glyph.height,
  };
  const edges = analyzeGlyphEdges(glyph);
  letterBounds[letterIndex] = { ...bounds, edges };
  const cols = isDefaultLetterEdit(edit) ? 1 : 8;
  const rows = isDefaultLetterEdit(edit) ? 1 : 8;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const u0 = col / cols;
      const u1 = (col + 1) / cols;
      const v0 = row / rows;
      const v1 = (row + 1) / rows;
      const sx0 = u0 * glyph.width;
      const sx1 = u1 * glyph.width;
      const sy0 = v0 * glyph.height;
      const sy1 = v1 * glyph.height;
      const p00 = mapGlyphPoint(u0, v0, bounds, edit, letterIndex, edges, settings);
      const p10 = mapGlyphPoint(u1, v0, bounds, edit, letterIndex, edges, settings);
      const p11 = mapGlyphPoint(u1, v1, bounds, edit, letterIndex, edges, settings);
      const p01 = mapGlyphPoint(u0, v1, bounds, edit, letterIndex, edges, settings);

      drawTriangle(
        glyph,
        [
          { x: sx0, y: sy0 },
          { x: sx1, y: sy0 },
          { x: sx1, y: sy1 },
        ],
        [p00, p10, p11],
        offCtx,
      );
      drawTriangle(
        glyph,
        [
          { x: sx0, y: sy0 },
          { x: sx1, y: sy1 },
          { x: sx0, y: sy1 },
        ],
        [p00, p11, p01],
        offCtx,
      );
    }
  }
}

function renderBaseText(settings) {
  const useBlock = settings.blockMode && !isBlockSourceEmpty(settings.blockText);
  const signature = baseTextKey(settings);
  if (signature === baseTextSignature) return;
  baseTextSignature = signature;

  if (useBlock) {
    renderBlockText(settings);
    return;
  }

  // Reset block-mode highlight layer when legacy text path is active.
  blockHasHighlights = false;

  const lines = settings.text.replace(/\r/g, "").split("\n").filter(Boolean);
  const safeLines = lines.length ? lines : ["type"];
  const padding = Math.max(168, settings.fontSize * 1.18);
  const lineHeight = settings.fontSize * 0.92;
  offCtx.font = fontString(settings);
  const widths = safeLines.map((line) => measureTrackedLine(line, settings));
  // Width if tracking were zero — used to fix the offscreen size so warp
  // coordinates stay stable when the user only changes spacing.
  const zeroTrackingWidths = safeLines.map((line) => measureTrackedLine(line, { ...settings, tracking: 0 }));
  const maxCharCount = Math.max(0, ...safeLines.map((line) => [...line].length - 1));
  // Tracking slider extends to +38 / -16 — reserve space for the largest
  // possible spread so the offscreen never resizes when the user nudges it.
  const trackingReserve = Math.max(0, maxCharCount * 38);
  const fixedTextWidth = Math.max(220, ...zeroTrackingWidths) + trackingReserve;
  const textWidth = Math.max(220, ...widths);
  const textHeight = Math.max(settings.fontSize, safeLines.length * lineHeight);
  offscreen.width = Math.ceil(fixedTextWidth + padding * 2);
  offscreen.height = Math.ceil(textHeight + padding * 2);
  baseMetrics = { width: offscreen.width, height: offscreen.height };
  letterBounds = [];

  offCtx.clearRect(0, 0, offscreen.width, offscreen.height);
  offCtx.fillStyle = "#000";
  offCtx.textBaseline = "middle";
  offCtx.textAlign = "left";
  offCtx.font = fontString(settings);

  let letterIndex = 0;
  safeLines.forEach((line, lineIndex) => {
    const chars = [...line];
    let x = (offscreen.width - widths[lineIndex]) / 2;
    const y = padding + settings.fontSize * 0.48 + lineIndex * lineHeight;

    chars.forEach((char, charIndex) => {
      const advance = offCtx.measureText(char).width;
      const local = chars.length <= 1 ? 0 : charIndex / (chars.length - 1) - 0.5;
      const lift = Math.sin((local + 0.5) * Math.PI * 2) * settings.italic * 0.3;
      drawGlyphToBase(char, x, y + lift, advance, settings, letterIndex);
      x += advance + settings.tracking;
      letterIndex += 1;
    });
  });

  tintCache.clear();
}

function blockRunFont(settings, run, baseSize) {
  const scale = run.scale || 1;
  const weight = run.weight || settings.fontWeight || 500;
  const italic = run.italic ? "italic" : "normal";
  return {
    font: `${italic} ${weight} ${Math.max(2, baseSize * scale)}px "${settings.fontFamily}", sans-serif`,
    size: Math.max(2, baseSize * scale),
  };
}

function renderBlockText(settings) {
  const parsed = parseBlockText(settings.blockText);

  // Per-line base size scales relative to the main fontSize slider.
  const baseSize = (line) => {
    const scale = (line.defaults && line.defaults.sizeScale) || 0.22;
    return Math.max(10, settings.fontSize * scale);
  };

  // Measure each line's pixel width and record per-line height.
  const measured = parsed.map((line) => {
    if (line.kind === "break") return { line, width: 0, height: settings.fontSize * 0.22 };
    if (line.kind === "rule") return { line, width: 0, height: settings.fontSize * 0.14 };
    const lineSize = baseSize(line);
    let width = 0;
    let maxSize = lineSize;
    line.runs.forEach((run) => {
      const { font, size } = blockRunFont(settings, run, lineSize);
      offCtx.font = font;
      width += offCtx.measureText(run.text || "").width;
      if (size > maxSize) maxSize = size;
    });
    return { line, width, height: maxSize * 1.18 };
  });

  const padding = Math.max(140, settings.fontSize * 0.6);
  const textWidth = Math.max(220, ...measured.map((m) => m.width));
  const textHeight = measured.reduce((sum, m) => sum + m.height, 0);
  offscreen.width = Math.ceil(textWidth + padding * 2);
  offscreen.height = Math.ceil(textHeight + padding * 2);
  baseMetrics = { width: offscreen.width, height: offscreen.height };
  letterBounds = [];

  // Highlight layer: same size as offscreen.
  blockHighlightsCanvas.width = offscreen.width;
  blockHighlightsCanvas.height = offscreen.height;
  blockHighlightsCtx.clearRect(0, 0, blockHighlightsCanvas.width, blockHighlightsCanvas.height);
  blockHasHighlights = false;

  // Main offscreen: monochrome silhouette compatible with existing tint pipeline.
  offCtx.clearRect(0, 0, offscreen.width, offscreen.height);
  offCtx.fillStyle = "#000";
  offCtx.textBaseline = "alphabetic";
  offCtx.textAlign = "left";

  let yCursor = padding;
  measured.forEach(({ line, width, height }) => {
    if (line.kind === "break") {
      yCursor += height;
      return;
    }
    if (line.kind === "rule") {
      const ruleY = yCursor + height * 0.45;
      const ruleH = Math.max(2, settings.fontSize * 0.035);
      offCtx.fillStyle = "#000";
      offCtx.fillRect(padding, ruleY, textWidth, ruleH);
      yCursor += height;
      return;
    }

    const lineSize = baseSize(line);
    const baseline = yCursor + height * 0.78;
    const startX = (offscreen.width - width) / 2;

    // Pass 1: highlights into separate canvas.
    let hx = startX;
    line.runs.forEach((run) => {
      const { font, size } = blockRunFont(settings, run, lineSize);
      offCtx.font = font;
      const runWidth = offCtx.measureText(run.text || "").width;
      if (run.highlight) {
        const padX = size * 0.12;
        const padY = size * 0.08;
        blockHighlightsCtx.fillStyle = run.highlight;
        blockHighlightsCtx.fillRect(
          hx - padX,
          baseline - size * 0.88 - padY,
          runWidth + padX * 2,
          size * 1.0 + padY * 2,
        );
        blockHasHighlights = true;
      }
      hx += runWidth;
    });

    // Pass 2: glyphs into the main offscreen as monochrome silhouette.
    let tx = startX;
    offCtx.fillStyle = "#000";
    line.runs.forEach((run) => {
      const { font } = blockRunFont(settings, run, lineSize);
      offCtx.font = font;
      offCtx.fillText(run.text || "", tx, baseline);
      tx += offCtx.measureText(run.text || "").width;
    });

    yCursor += height;
  });

  tintCache.clear();
}

function getTintedCanvas(color, alpha = 1) {
  const key = `${color}-${alpha}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const layerCtx = layer.getContext("2d");
  layerCtx.clearRect(0, 0, layer.width, layer.height);
  layerCtx.globalAlpha = alpha;
  layerCtx.fillStyle = color;
  layerCtx.fillRect(0, 0, layer.width, layer.height);
  layerCtx.globalCompositeOperation = "destination-in";
  layerCtx.globalAlpha = 1;
  layerCtx.drawImage(offscreen, 0, 0);
  tintCache.set(key, layer);
  return layer;
}

function fillPattern(targetCtx, settings, width, height) {
  const scale = Math.max(4, settings.patternScale);
  targetCtx.clearRect(0, 0, width, height);

  if (settings.fillMode === "transparent") {
    return;
  }

  if (settings.fillMode === "gradient") {
    const gradient = targetCtx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, settings.fillColor);
    gradient.addColorStop(0.48, settings.meshColor);
    gradient.addColorStop(1, settings.shadowColor);
    targetCtx.fillStyle = gradient;
    targetCtx.fillRect(0, 0, width, height);
  } else if (settings.fillMode === "checker") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += scale) {
      for (let x = 0; x < width; x += scale) {
        if (((x / scale) + (y / scale)) % 2 < 1) {
          targetCtx.fillStyle = settings.meshColor;
          targetCtx.fillRect(x, y, scale, scale);
        }
      }
    }
  } else if (settings.fillMode === "matrix") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    const cell = Math.max(5, scale * 0.48);
    targetCtx.fillStyle = settings.meshColor;
    for (let y = 0; y < height; y += cell) {
      for (let x = 0; x < width; x += cell) {
        const n = smoothNoise(x * 0.07 + y * 0.11);
        if (n > 0.36) {
          const size = cell * (n > 0.76 ? 0.85 : 0.42);
          targetCtx.fillRect(x + cell * 0.08, y + cell * 0.08, size, size);
        }
      }
    }
  } else if (settings.fillMode === "dots") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.fillStyle = settings.meshColor;
    for (let y = scale * 0.6; y < height; y += scale) {
      for (let x = scale * 0.6; x < width; x += scale) {
        const radius = scale * (0.18 + smoothNoise(x * 0.03 + y * 0.07) * 0.18);
        targetCtx.beginPath();
        targetCtx.arc(x, y, radius, 0, Math.PI * 2);
        targetCtx.fill();
      }
    }
  } else if (settings.fillMode === "stripes") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.strokeStyle = settings.meshColor;
    targetCtx.lineWidth = Math.max(2, scale * 0.26);
    for (let x = -height; x < width + height; x += scale) {
      targetCtx.beginPath();
      targetCtx.moveTo(x, height);
      targetCtx.lineTo(x + height, 0);
      targetCtx.stroke();
    }
  } else if (settings.fillMode === "scan") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    targetCtx.fillStyle = rgba(settings.strokeColor, 0.72);
    for (let y = 0; y < height; y += Math.max(3, scale * 0.42)) {
      targetCtx.fillRect(0, y, width, Math.max(1, scale * 0.12));
    }
  } else if (settings.fillMode === "noise") {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
    for (let i = 0; i < width * height * 0.004; i += 1) {
      const x = smoothNoise(i * 9.4) * width;
      const y = smoothNoise(i * 13.8) * height;
      const size = Math.max(2, scale * (0.12 + smoothNoise(i) * 0.34));
      targetCtx.fillStyle = i % 3 === 0 ? settings.meshColor : i % 3 === 1 ? settings.shadowColor : settings.strokeColor;
      targetCtx.globalAlpha = 0.35 + smoothNoise(i * 2.1) * 0.55;
      targetCtx.fillRect(x, y, size, size * (0.5 + smoothNoise(i * 1.7)));
    }
    targetCtx.globalAlpha = 1;
  } else {
    targetCtx.fillStyle = settings.fillColor;
    targetCtx.fillRect(0, 0, width, height);
  }
}

function applyTextCuts(layerCtx, settings, width, height) {
  const scale = Math.max(4, settings.patternScale);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "destination-out";

  if (settings.inlineCut > 0) {
    const gap = Math.max(8, 34 - settings.inlineCut * 0.18);
    layerCtx.globalAlpha = Math.min(0.9, settings.inlineCut / 100);
    for (let y = height * 0.18; y < height * 0.84; y += gap) {
      layerCtx.fillRect(width * 0.08, y, width * 0.86, Math.max(1, scale * 0.12));
    }
    for (let x = width * 0.14; x < width * 0.9; x += gap * 1.7) {
      layerCtx.fillRect(x, height * 0.18, Math.max(1, scale * 0.08), height * 0.62);
    }
  }

  if (settings.holePunch > 0) {
    layerCtx.globalAlpha = Math.min(0.95, settings.holePunch / 115);
    const count = Math.round(settings.holePunch * 1.7);
    for (let i = 0; i < count; i += 1) {
      const x = width * (0.1 + smoothNoise(i * 3.7) * 0.82);
      const y = height * (0.18 + smoothNoise(i * 8.2) * 0.62);
      const w = scale * (0.35 + smoothNoise(i * 2.6) * 1.1);
      const h = scale * (0.18 + smoothNoise(i * 5.4) * 0.62);
      if (i % 4 === 0) {
        layerCtx.beginPath();
        layerCtx.arc(x, y, w * 0.5, 0, Math.PI * 2);
        layerCtx.fill();
      } else {
        layerCtx.fillRect(x, y, w, h);
      }
    }
  }

  if (settings.roughen > 0) {
    layerCtx.globalAlpha = Math.min(0.9, settings.roughen / 120);
    const count = Math.round(settings.roughen * 2.4);
    for (let i = 0; i < count; i += 1) {
      const x = width * smoothNoise(i * 2.3);
      const y = height * smoothNoise(i * 4.7);
      const w = scale * (0.2 + smoothNoise(i * 9.1) * 2.3);
      const h = Math.max(1, scale * (0.08 + smoothNoise(i * 6.6) * 0.32));
      layerCtx.save();
      layerCtx.translate(x, y);
      layerCtx.rotate((smoothNoise(i * 2.9) - 0.5) * 0.45);
      layerCtx.fillRect(0, 0, w, h);
      layerCtx.restore();
    }
  }

  layerCtx.restore();
}

function maskAlpha(data, width, height, x, y) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= width || iy >= height) return 0;
  return data[(iy * width + ix) * 4 + 3];
}

function drawImpulseDot(targetCtx, x, y, radius, settings, seed) {
  const shadowX = x + radius * (0.18 + smoothNoise(seed + 11) * 0.22);
  const shadowY = y + radius * (0.16 + smoothNoise(seed + 17) * 0.28);
  targetCtx.fillStyle = rgba(settings.shadowColor, 0.36);
  targetCtx.beginPath();
  targetCtx.arc(shadowX, shadowY, radius * 1.08, 0, Math.PI * 2);
  targetCtx.fill();

  targetCtx.fillStyle = seed % 3 > 1 ? rgba(settings.meshColor, 0.82) : rgba(settings.strokeColor, 0.88);
  targetCtx.beginPath();
  targetCtx.arc(x, y, radius, 0, Math.PI * 2);
  targetCtx.fill();

  targetCtx.fillStyle = "rgba(255, 255, 255, 0.38)";
  targetCtx.beginPath();
  targetCtx.arc(x - radius * 0.25, y - radius * 0.28, Math.max(0.8, radius * 0.34), 0, Math.PI * 2);
  targetCtx.fill();
}

function drawDotCluster(targetCtx, x, y, radius, settings, seed, tx = 0, ty = 0, density = 0) {
  drawImpulseDot(targetCtx, x, y, radius, settings, seed);
  const extra = Math.round(Math.max(0, density) * 2);
  for (let i = 0; i < extra; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const drift = radius * (0.58 + smoothNoise(seed + i * 13) * 0.58);
    const angle = smoothNoise(seed + i * 19) * Math.PI * 2;
    const px = x + tx * drift * side + Math.cos(angle) * radius * 0.22;
    const py = y + ty * drift * side + Math.sin(angle) * radius * 0.22;
    drawImpulseDot(targetCtx, px, py, radius * (0.72 + smoothNoise(seed + i * 29) * 0.22), settings, seed + i * 37);
  }
}

function getClumpedTextCanvas(settings) {
  if (settings.edgeClump <= 0) return null;
  const key = `clump-${settings.edgeClump}-${settings.edgeImpulse}-${settings.edgeDotSize}-${settings.edgeSpread}-${settings.edgeBreak}-${settings.strokeColor}-${settings.meshColor}-${settings.shadowColor}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const width = offscreen.width;
  const height = offscreen.height;
  const mask = offCtx.getImageData(0, 0, width, height).data;
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const layerCtx = layer.getContext("2d");
  const amount = settings.edgeClump / 100;
  const impulse = Math.max(0.2, settings.edgeImpulse / 120);
  const dot = Math.max(7, settings.edgeDotSize * (0.72 + amount * 0.62));
  const step = Math.max(9, dot * (0.92 + (1 - amount) * 0.3));
  const probe = Math.max(3, dot * 0.45);
  const alphaGate = 18;
  const breakRatio = settings.edgeBreak / 100;
  const maxMarks = Math.round(160 + amount * 420);
  let marks = 0;

  layerCtx.clearRect(0, 0, width, height);
  layerCtx.globalAlpha = Math.min(1, 0.62 + amount * 0.38);

  for (let y = step; y < height - step && marks < maxMarks; y += step) {
    const rowShift = (Math.floor(y / step) % 2) * step * 0.42;
    for (let x = step + rowShift; x < width - step && marks < maxMarks; x += step) {
      const alpha = maskAlpha(mask, width, height, x, y);
      if (alpha < alphaGate) continue;

      const left = maskAlpha(mask, width, height, x - probe, y);
      const right = maskAlpha(mask, width, height, x + probe, y);
      const top = maskAlpha(mask, width, height, x, y - probe);
      const bottom = maskAlpha(mask, width, height, x, y + probe);
      const edge = Math.min(left, right, top, bottom) < alphaGate;
      const clusterGate = smoothNoise(Math.floor(x / (step * 2.6)) * 5.1 + Math.floor(y / (step * 2.1)) * 7.7);
      const grainGate = smoothNoise(x * 0.044 + y * 0.031);
      if (!edge && grainGate < 0.68 + breakRatio * 0.16) continue;
      if (edge && clusterGate < breakRatio * 0.34) continue;

      let nx = left - right;
      let ny = top - bottom;
      const normalLength = Math.hypot(nx, ny);
      if (normalLength < 1) {
        const angle = smoothNoise(x * 0.025 + y * 0.04) * Math.PI * 2;
        nx = Math.cos(angle);
        ny = Math.sin(angle);
      } else {
        nx /= normalLength;
        ny /= normalLength;
      }
      const tx = -ny;
      const ty = nx;
      const pulse = smoothNoise(x * 0.083 + y * 0.057);
      const innerPush = edge ? settings.edgeSpread * amount * impulse * (pulse - 0.18) * 0.45 : dot * (pulse - 0.5) * 0.22;
      const tangentJitter = (smoothNoise(x * 0.12 + y * 0.14) - 0.5) * dot * 0.38;
      const px = x + nx * innerPush + tx * tangentJitter;
      const py = y + ny * innerPush + ty * tangentJitter;
      const radius = dot * (edge ? 0.28 + pulse * 0.38 : 0.2 + pulse * 0.28);

      drawDotCluster(layerCtx, px, py, radius, settings, Math.round(x + y * 1.3), tx, ty, edge ? 0.95 : pulse > 0.72 ? 0.55 : 0);
      marks += 1;

      if (edge && amount > 0.56 && pulse > 0.42 && marks < maxMarks) {
        drawImpulseDot(
          layerCtx,
          px + nx * dot * (0.42 + pulse * 0.85),
          py + ny * dot * (0.42 + pulse * 0.85),
          radius * (0.45 + pulse * 0.22),
          settings,
          Math.round(x * 1.9 + y * 0.6),
        );
        marks += 1;
      }
    }
  }

  layerCtx.globalAlpha = 1;
  tintCache.set(key, layer);
  return layer;
}

function getImpulseEdgeCanvas(settings) {
  if (settings.edgeImpulse <= 0) return null;
  const key = `impulse-${settings.edgeImpulse}-${settings.edgeDotSize}-${settings.edgeSpread}-${settings.edgeBreak}-${settings.strokeColor}-${settings.meshColor}-${settings.shadowColor}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const width = offscreen.width;
  const height = offscreen.height;
  const mask = offCtx.getImageData(0, 0, width, height).data;
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const layerCtx = layer.getContext("2d");
  const amount = settings.edgeImpulse / 100;
  const dot = Math.max(2, settings.edgeDotSize);
  const spread = settings.edgeSpread * amount;
  const breakRatio = settings.edgeBreak / 100;
  const step = Math.max(8, dot * 0.9);
  const probe = Math.max(2, dot * 0.42);
  const alphaGate = 24;
  const maxMarks = Math.round(220 + amount * 620);
  let marks = 0;

  layerCtx.clearRect(0, 0, width, height);
  layerCtx.globalAlpha = Math.min(0.98, 0.28 + amount * 0.64);

  for (let y = step; y < height - step && marks < maxMarks; y += step) {
    for (let x = step; x < width - step && marks < maxMarks; x += step) {
      if (smoothNoise(x * 0.011 + y * 0.019) < 0.18) continue;
      if (maskAlpha(mask, width, height, x, y) < alphaGate) continue;
      const left = maskAlpha(mask, width, height, x - probe, y);
      const right = maskAlpha(mask, width, height, x + probe, y);
      const top = maskAlpha(mask, width, height, x, y - probe);
      const bottom = maskAlpha(mask, width, height, x, y + probe);
      const edge = Math.min(left, right, top, bottom) < alphaGate;
      if (!edge) continue;

      const cellGate = smoothNoise(Math.floor(x / (step * 3)) * 4.7 + Math.floor(y / (step * 2.4)) * 6.1);
      const grainGate = smoothNoise(x * 0.032 + y * 0.047);
      if (cellGate < breakRatio * 0.58 || grainGate < breakRatio * 0.24) continue;

      let nx = left - right;
      let ny = top - bottom;
      const length = Math.hypot(nx, ny);
      if (length < 1) {
        const angle = smoothNoise(x * 0.05 + y * 0.08) * Math.PI * 2;
        nx = Math.cos(angle);
        ny = Math.sin(angle);
      } else {
        nx /= length;
        ny /= length;
      }
      const tx = -ny;
      const ty = nx;
      const pulse = smoothNoise(x * 0.091 + y * 0.067);
      const outward = spread * (0.18 + pulse * 0.92);
      const wobble = (smoothNoise(x * 0.13 + y * 0.11) - 0.5) * dot * 0.9;
      const px = x + nx * outward + tx * wobble;
      const py = y + ny * outward + ty * wobble;
      const radius = dot * (0.24 + pulse * 0.56) * (0.78 + amount * 0.26);

      drawDotCluster(layerCtx, px, py, radius, settings, Math.round(x + y), tx, ty, pulse > 0.68 ? 0.85 : 0);
      marks += 1;

      if (amount > 0.75 && pulse > 0.82) {
        drawImpulseDot(
          layerCtx,
          px + nx * dot * (0.55 + pulse),
          py + ny * dot * (0.55 + pulse),
          radius * 0.58,
          settings,
          Math.round(x * 1.7 + y * 0.4),
        );
        marks += 1;
      }
    }
  }

  layerCtx.globalAlpha = 1;
  tintCache.set(key, layer);
  return layer;
}

function applyTexture(layerCtx, settings, width, height) {
  if (settings.textureMode === "none" || settings.textureAmount <= 0) return;
  const amount = settings.textureAmount / 100;
  const scale = Math.max(4, settings.patternScale);

  layerCtx.save();
  if (settings.textureMode === "photocopy" || settings.textureMode === "thermal") {
    layerCtx.globalCompositeOperation = "destination-out";
    layerCtx.globalAlpha = Math.min(0.62, amount * 0.5);
    const count = settings.textureMode === "thermal" ? 42 : 120;
    for (let i = 0; i < count; i += 1) {
      const x = smoothNoise(i * 2.7) * width;
      const y = smoothNoise(i * 8.1) * height;
      const w = settings.textureMode === "thermal" ? width * (0.12 + smoothNoise(i * 4) * 0.38) : scale * (0.3 + smoothNoise(i) * 1.8);
      const h = settings.textureMode === "thermal" ? Math.max(1, scale * 0.08) : scale * (0.1 + smoothNoise(i * 5) * 0.5);
      layerCtx.fillRect(x, y, w, h);
    }
  }

  layerCtx.globalCompositeOperation = "source-atop";
  layerCtx.globalAlpha = Math.min(0.88, amount);

  if (settings.textureMode === "toner" || settings.textureMode === "photocopy") {
    const count = Math.round(140 + amount * 260);
    for (let i = 0; i < count; i += 1) {
      const x = smoothNoise(i * 6.3) * width;
      const y = smoothNoise(i * 9.7) * height;
      const size = scale * (0.08 + smoothNoise(i * 3.1) * 0.42);
      layerCtx.fillStyle = i % 2 ? rgba(settings.strokeColor, 0.55) : rgba(settings.shadowColor, 0.5);
      layerCtx.fillRect(x, y, size, size * (0.4 + smoothNoise(i * 5.2)));
    }
  } else if (settings.textureMode === "halftone") {
    layerCtx.fillStyle = rgba(settings.strokeColor, 0.72);
    const step = Math.max(6, scale * 0.85);
    for (let y = step * 0.5; y < height; y += step) {
      for (let x = step * 0.5; x < width; x += step) {
        const radius = step * (0.12 + smoothNoise(x * 0.021 + y * 0.034) * 0.34 * amount);
        layerCtx.beginPath();
        layerCtx.arc(x, y, radius, 0, Math.PI * 2);
        layerCtx.fill();
      }
    }
  } else if (settings.textureMode === "barcode") {
    for (let x = 0; x < width; x += scale * (0.32 + smoothNoise(x * 0.13))) {
      const barW = Math.max(1, scale * (0.08 + smoothNoise(x * 0.19) * 0.38));
      layerCtx.fillStyle = smoothNoise(x * 0.17) > 0.55 ? rgba(settings.strokeColor, 0.65) : rgba(settings.shadowColor, 0.5);
      layerCtx.fillRect(x, height * 0.12, barW, height * 0.78);
    }
  } else if (settings.textureMode === "thermal") {
    layerCtx.fillStyle = rgba(settings.meshColor, 0.48);
    for (let y = 0; y < height; y += Math.max(3, scale * 0.34)) {
      const x = smoothNoise(y * 0.23) * width * 0.14;
      layerCtx.fillRect(x, y, width * (0.55 + smoothNoise(y * 0.39) * 0.45), 1);
    }
  } else if (settings.textureMode === "glue") {
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.56);
    layerCtx.lineWidth = Math.max(1, scale * 0.12);
    for (let i = 0; i < 22; i += 1) {
      const y = smoothNoise(i * 4.8) * height;
      layerCtx.beginPath();
      layerCtx.moveTo(width * smoothNoise(i), y);
      layerCtx.bezierCurveTo(
        width * smoothNoise(i * 2.2),
        y + scale * (smoothNoise(i * 3.4) - 0.5) * 5,
        width * smoothNoise(i * 5.6),
        y + scale * (smoothNoise(i * 7.4) - 0.5) * 7,
        width * smoothNoise(i * 8.2),
        y + scale * (smoothNoise(i * 11.1) - 0.5) * 4,
      );
      layerCtx.stroke();
    }
  } else if (settings.textureMode === "dither") {
    const step = Math.max(2, Math.round(scale * 0.28));
    layerCtx.fillStyle = rgba(settings.strokeColor, 0.62);
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        if ((Math.floor(x / step) + Math.floor(y / step) + Math.floor(smoothNoise(x * y) * 2)) % 3 === 0) {
          layerCtx.fillRect(x, y, step, step);
        }
      }
    }
  } else if (settings.textureMode === "dotfield" || settings.textureMode === "security") {
    layerCtx.fillStyle = rgba(settings.strokeColor, settings.textureMode === "security" ? 0.68 : 0.58);
    const step = Math.max(5, scale * 0.52);
    for (let y = step * 0.4; y < height; y += step) {
      for (let x = step * 0.4; x < width; x += step) {
        const wave = Math.sin((x * 0.018 + y * 0.026) * Math.PI) * 0.5 + 0.5;
        const gate = settings.textureMode === "security" ? smoothNoise(Math.floor(x / step) * 3 + Math.floor(y / step) * 7) : 1;
        if (gate < 0.22) continue;
        layerCtx.beginPath();
        layerCtx.arc(x, y, step * (0.12 + wave * 0.18 * amount), 0, Math.PI * 2);
        layerCtx.fill();
      }
    }
  } else if (settings.textureMode === "pixelgrid") {
    const step = Math.max(4, Math.round(scale * 0.42));
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const n = smoothNoise(x * 0.09 + y * 0.15);
        if (n < 0.38) continue;
        layerCtx.fillStyle = n > 0.72 ? rgba(settings.meshColor, 0.7) : rgba(settings.strokeColor, 0.56);
        layerCtx.fillRect(x, y, step * (n > 0.82 ? 2 : 1), step);
      }
    }
  } else if (settings.textureMode === "pcb") {
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.62);
    layerCtx.lineWidth = Math.max(1, scale * 0.1);
    const step = Math.max(9, scale * 0.78);
    for (let y = step; y < height; y += step * 1.6) {
      let x = step * smoothNoise(y * 0.03);
      layerCtx.beginPath();
      layerCtx.moveTo(x, y);
      while (x < width - step) {
        x += step * (0.6 + smoothNoise(x * y) * 1.2);
        const ny = y + (smoothNoise(x * 0.12 + y) - 0.5) * step * 1.4;
        layerCtx.lineTo(x, ny);
        if (smoothNoise(x + y) > 0.72) {
          layerCtx.moveTo(x, ny);
          layerCtx.lineTo(x, ny + step * (smoothNoise(x) > 0.5 ? 1 : -1));
          layerCtx.moveTo(x, ny);
        }
      }
      layerCtx.stroke();
    }
  }

  layerCtx.restore();
}

function pixelateCanvas(source, amount) {
  const step = Math.round(amount);
  if (step <= 1) return source;

  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(source.width / step));
  small.height = Math.max(1, Math.round(source.height / step));
  const smallCtx = small.getContext("2d");
  smallCtx.imageSmoothingEnabled = false;
  smallCtx.drawImage(source, 0, 0, small.width, small.height);

  const pixelated = document.createElement("canvas");
  pixelated.width = source.width;
  pixelated.height = source.height;
  const pixelCtx = pixelated.getContext("2d");
  pixelCtx.imageSmoothingEnabled = false;
  pixelCtx.drawImage(small, 0, 0, pixelated.width, pixelated.height);
  return pixelated;
}

function isMaskEdge(mask, width, height, x, y, probe, alphaGate) {
  return (
    maskAlpha(mask, width, height, x - probe, y) < alphaGate ||
    maskAlpha(mask, width, height, x + probe, y) < alphaGate ||
    maskAlpha(mask, width, height, x, y - probe) < alphaGate ||
    maskAlpha(mask, width, height, x, y + probe) < alphaGate
  );
}

function getDotBodyCanvas(settings) {
  const key = `dotbody-${settings.dotBodyMode}-${settings.dotSize}-${settings.dotSpacing}-${settings.dotDropout}-${settings.dotJitter}-${settings.fillAlpha}-${settings.textureMode}-${settings.textureAmount}-${settings.fillColor}-${settings.meshColor}-${settings.shadowColor}-${settings.strokeColor}-${settings.patternScale}-${settings.inlineCut}-${settings.holePunch}-${settings.roughen}-${settings.pixelate}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const width = offscreen.width;
  const height = offscreen.height;
  const mask = offCtx.getImageData(0, 0, width, height).data;
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const layerCtx = layer.getContext("2d");
  const step = Math.max(5, settings.dotSpacing);
  const dot = Math.max(4, settings.dotSize);
  const jitter = Math.max(0, settings.dotJitter);
  const dropout = settings.dotDropout / 100;
  const alphaGate = 18;
  const probe = Math.max(3, step * 0.62);
  const mode = settings.dotBodyMode || "full";
  const dotSettings = { ...settings, strokeColor: settings.fillColor || settings.strokeColor };
  const maxMarks = 5200;
  let marks = 0;

  layerCtx.clearRect(0, 0, width, height);
  layerCtx.globalAlpha = settings.fillAlpha / 100;

  for (let y = step * 0.52, row = 0; y < height - step * 0.35 && marks < maxMarks; y += step, row += 1) {
    const rowShift = row % 2 ? step * 0.48 : 0;
    for (let x = step * 0.5 + rowShift; x < width - step * 0.35 && marks < maxMarks; x += step) {
      if (maskAlpha(mask, width, height, x, y) < alphaGate) continue;
      const edge = isMaskEdge(mask, width, height, x, y, probe, alphaGate);
      if (mode === "edge" && !edge) continue;

      const cellSeed = Math.floor(x / step) * 17.13 + Math.floor(y / step) * 31.71;
      const gate = smoothNoise(cellSeed + 5);
      const edgeHold = edge ? 0.34 : 1;
      if (gate < dropout * edgeHold) continue;

      const jitterX = (smoothNoise(cellSeed + 13) - 0.5) * jitter;
      const jitterY = (smoothNoise(cellSeed + 29) - 0.5) * jitter;
      const edgeBoost = edge ? 1.08 : 1;
      const mixedBoost = mode === "mixed" && edge ? 1.18 : 1;
      const radiusNoise = 0.9 + smoothNoise(cellSeed + 41) * 0.22;
      const radius = dot * 0.5 * edgeBoost * mixedBoost * radiusNoise;
      const px = x + jitterX;
      const py = y + jitterY;
      const density = mode === "mixed" && edge ? 0.82 : edge ? 0.28 : 0;
      drawDotCluster(layerCtx, px, py, radius, dotSettings, Math.round(cellSeed), 1, row % 2 ? 0.35 : -0.35, density);
      marks += 1;
    }
  }

  layerCtx.globalAlpha = 1;
  applyTextCuts(layerCtx, settings, width, height);
  applyTexture(layerCtx, settings, width, height);

  const result = pixelateCanvas(layer, settings.pixelate);
  tintCache.set(key, result);
  return result;
}

function getStyledTextCanvas(settings) {
  if (settings.fillMode === "dotbody") return getDotBodyCanvas(settings);

  const key = `styled-${settings.fillMode}-${settings.fillAlpha}-${settings.textureMode}-${settings.textureAmount}-${settings.fillColor}-${settings.meshColor}-${settings.shadowColor}-${settings.strokeColor}-${settings.patternScale}-${settings.inlineCut}-${settings.holePunch}-${settings.roughen}-${settings.pixelate}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const layerCtx = layer.getContext("2d");
  fillPattern(layerCtx, settings, layer.width, layer.height);
  layerCtx.globalCompositeOperation = "destination-in";
  layerCtx.globalAlpha = settings.fillAlpha / 100;
  layerCtx.drawImage(offscreen, 0, 0);
  layerCtx.globalAlpha = 1;
  layerCtx.globalCompositeOperation = "source-over";
  applyTextCuts(layerCtx, settings, layer.width, layer.height);
  applyTexture(layerCtx, settings, layer.width, layer.height);

  const result = pixelateCanvas(layer, settings.pixelate);
  tintCache.set(key, result);
  return result;
}

function getExpandedTextMask(radius) {
  const key = `mask-expand-${Math.ceil(radius)}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);
  const mask = document.createElement("canvas");
  mask.width = offscreen.width;
  mask.height = offscreen.height;
  const maskCtx = mask.getContext("2d");
  const safeRadius = Math.max(0, Math.ceil(radius));
  const step = Math.max(1, Math.floor(Math.max(1, safeRadius) / 5));
  for (let y = -safeRadius; y <= safeRadius; y += step) {
    for (let x = -safeRadius; x <= safeRadius; x += step) {
      if (safeRadius === 0 || x * x + y * y <= safeRadius * safeRadius) {
        maskCtx.drawImage(offscreen, x, y);
      }
    }
  }
  tintCache.set(key, mask);
  return mask;
}

function getErodedTextMask(radius) {
  const safeRadius = Math.max(0, Math.ceil(radius));
  const key = `mask-erode-${safeRadius}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const mask = document.createElement("canvas");
  mask.width = offscreen.width;
  mask.height = offscreen.height;
  const maskCtx = mask.getContext("2d");
  maskCtx.drawImage(offscreen, 0, 0);
  if (safeRadius > 0) {
    const step = Math.max(1, Math.floor(Math.max(1, safeRadius) / 4));
    maskCtx.globalCompositeOperation = "destination-in";
    for (let y = -safeRadius; y <= safeRadius; y += step) {
      for (let x = -safeRadius; x <= safeRadius; x += step) {
        if ((x === 0 && y === 0) || x * x + y * y > safeRadius * safeRadius) continue;
        maskCtx.drawImage(offscreen, x, y);
      }
    }
    maskCtx.globalCompositeOperation = "source-over";
  }
  tintCache.set(key, mask);
  return mask;
}

function subtractMask(baseMask, cutMask) {
  const mask = document.createElement("canvas");
  mask.width = offscreen.width;
  mask.height = offscreen.height;
  const maskCtx = mask.getContext("2d");
  maskCtx.drawImage(baseMask, 0, 0);
  maskCtx.globalCompositeOperation = "destination-out";
  maskCtx.drawImage(cutMask, 0, 0);
  maskCtx.globalCompositeOperation = "source-over";
  return mask;
}

function getStrokeBandMask(settings, offset, width) {
  const safeOffset = Math.max(0, offset);
  const safeWidth = Math.max(0, width);
  const align = settings.strokeAlign || "outside";
  const key = `stroke-band-${align}-${safeOffset}-${safeWidth}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  let mask;
  if (align === "inside") {
    mask = subtractMask(getErodedTextMask(safeOffset), getErodedTextMask(safeOffset + safeWidth));
  } else if (align === "center") {
    const half = safeWidth * 0.5;
    const outside = subtractMask(getExpandedTextMask(safeOffset + half), getExpandedTextMask(safeOffset));
    const inside = subtractMask(getErodedTextMask(safeOffset), getErodedTextMask(safeOffset + half));
    const comboCtx = outside.getContext("2d");
    comboCtx.drawImage(inside, 0, 0);
    mask = outside;
  } else {
    mask = subtractMask(getExpandedTextMask(safeOffset + safeWidth), getExpandedTextMask(safeOffset));
  }

  tintCache.set(key, mask);
  return mask;
}

function strokeLayerColor(settings, index) {
  if (index === 0) return settings.strokeColor;
  if (index % 3 === 1) return settings.meshColor;
  if (index % 3 === 2) return settings.shadowColor;
  return settings.strokeColor;
}

function drawSingleBeadContour(layerCtx, outlineLayer, outerMask, settings) {
  const width = outlineLayer.width;
  const height = outlineLayer.height;
  const outlineData = outlineLayer.getContext("2d").getImageData(0, 0, width, height).data;
  const outerData = outerMask.getContext("2d").getImageData(0, 0, width, height).data;
  const beadLayer = document.createElement("canvas");
  beadLayer.width = width;
  beadLayer.height = height;
  const beadCtx = beadLayer.getContext("2d");
  const step = Math.max(16, settings.patternScale * 1.55, settings.strokeWidth * 2.2);
  const probe = Math.max(5, step * 0.55);
  const radius = Math.max(5, settings.patternScale * 0.42, settings.strokeWidth * 0.88);
  const breakChance = settings.strokeBreak / 140;
  let marks = 0;
  const maxMarks = 260;

  for (let y = step * 0.5; y < height - step * 0.5 && marks < maxMarks; y += step) {
    const rowShift = (Math.floor(y / step) % 2) * step * 0.32;
    for (let x = step * 0.5 + rowShift; x < width - step * 0.5 && marks < maxMarks; x += step) {
      if (maskAlpha(outlineData, width, height, x, y) < 20) continue;
      const outerHere = maskAlpha(outerData, width, height, x, y);
      if (outerHere < 20) continue;
      const outsideOuter =
        maskAlpha(outerData, width, height, x - probe, y) < 20 ||
        maskAlpha(outerData, width, height, x + probe, y) < 20 ||
        maskAlpha(outerData, width, height, x, y - probe) < 20 ||
        maskAlpha(outerData, width, height, x, y + probe) < 20;
      if (!outsideOuter) continue;
      const pulse = smoothNoise(x * 0.039 + y * 0.061);
      if (pulse < breakChance) continue;
      const left = maskAlpha(outerData, width, height, x - probe, y);
      const right = maskAlpha(outerData, width, height, x + probe, y);
      const top = maskAlpha(outerData, width, height, x, y - probe);
      const bottom = maskAlpha(outerData, width, height, x, y + probe);
      let nx = left - right;
      let ny = top - bottom;
      const length = Math.hypot(nx, ny) || 1;
      nx /= length;
      ny /= length;
      const tx = -ny;
      const ty = nx;
      const jitter = (smoothNoise(x * 0.11 + y * 0.13) - 0.5) * radius * 0.75;
      const px = x + nx * settings.strokeOffset * 0.12 + tx * jitter;
      const py = y + ny * settings.strokeOffset * 0.12 + ty * jitter;
      const beadRadius = radius * (0.82 + pulse * 0.55);

      drawDotCluster(beadCtx, px, py, beadRadius, settings, Math.round(x * 1.3 + y), tx, ty, pulse > 0.62 ? 0.8 : 0.15);
      marks += 1;
    }
  }

  layerCtx.drawImage(beadLayer, 0, 0);
}

function getOutlineCanvas(settings) {
  if (settings.strokeWidth <= 0) return null;
  const dotContourMode = settings.strokeMode === "beads" || settings.strokeMode === "edgedots" || settings.strokeMode === "pulsebeads";
  const pulseKey = settings.strokeMode === "pulsebeads"
    ? `${Math.round((settings.motionPhase || 0) * 16)}-${Math.round((settings.audioOutlinePulse || 0) * 20)}`
    : "static";
  const key = `outline-${settings.strokeColor}-${settings.meshColor}-${settings.shadowColor}-${settings.strokeMode}-${settings.strokeAlign}-${settings.strokeWidth}-${settings.strokeOffset}-${settings.outlineLayers}-${settings.outlineGap}-${settings.strokeBreak}-${settings.patternScale}-${pulseKey}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const layerCtx = layer.getContext("2d");
  const layerCount = Math.max(1, Math.round(settings.outlineLayers || 1));
  const gap = Math.max(0, settings.outlineGap || 0);
  const masks = [];
  for (let index = 0; index < layerCount; index += 1) {
    const offset = settings.strokeOffset + index * (settings.strokeWidth + gap);
    const mask = getStrokeBandMask(settings, offset, settings.strokeWidth);
    masks.push(mask);
    if (dotContourMode) continue;
    const color = strokeLayerColor(settings, index);
    const colored = document.createElement("canvas");
    colored.width = layer.width;
    colored.height = layer.height;
    const coloredCtx = colored.getContext("2d");
    coloredCtx.fillStyle = color;
    coloredCtx.fillRect(0, 0, colored.width, colored.height);
    coloredCtx.globalCompositeOperation = "destination-in";
    coloredCtx.drawImage(mask, 0, 0);
    layerCtx.drawImage(colored, 0, 0);
  }

  if (dotContourMode) {
    masks.forEach((mask, index) => {
      const pulse = settings.strokeMode === "pulsebeads" ? 1 + (settings.audioOutlinePulse || 0) * 0.8 + triangle01((settings.motionPhase || 0) + index * 0.13) * 0.35 : 1;
      const beadSettings = {
        ...settings,
        strokeColor: strokeLayerColor(settings, index),
        patternScale: settings.strokeMode === "edgedots" ? Math.max(10, settings.patternScale * 1.35) : settings.patternScale,
        strokeWidth: settings.strokeMode === "edgedots" ? Math.max(settings.strokeWidth, settings.edgeDotSize || 10) : settings.strokeWidth * pulse,
        strokeBreak: settings.strokeMode === "edgedots" ? Math.min(82, Math.max(settings.strokeBreak, settings.edgeBreak * 0.6)) : settings.strokeBreak,
      };
      drawSingleBeadContour(layerCtx, mask, mask, beadSettings);
    });
  }

  const width = layer.width;
  const height = layer.height;
  if (settings.strokeBreak > 0) {
    layerCtx.save();
    layerCtx.globalCompositeOperation = "destination-out";
    layerCtx.globalAlpha = Math.min(0.88, settings.strokeBreak / 100);
    const count = Math.round(20 + settings.strokeBreak * 1.4);
    for (let i = 0; i < count; i += 1) {
      const x = smoothNoise(i * 4.9) * width;
      const y = smoothNoise(i * 7.6) * height;
      const w = settings.patternScale * (0.6 + smoothNoise(i * 2.1) * 3.4);
      const h = Math.max(2, settings.patternScale * (0.12 + smoothNoise(i * 5.2) * 0.55));
      layerCtx.save();
      layerCtx.translate(x, y);
      layerCtx.rotate((smoothNoise(i * 3.8) - 0.5) * 0.9);
      layerCtx.fillRect(0, 0, w, h);
      layerCtx.restore();
    }
    layerCtx.restore();
  }

  if (settings.strokeMode === "double") {
    layerCtx.save();
    layerCtx.globalAlpha = 0.62;
    layerCtx.globalCompositeOperation = "source-over";
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.72);
    layerCtx.lineWidth = Math.max(1, settings.strokeWidth * 0.24);
    for (let y = height * 0.22; y < height * 0.82; y += Math.max(12, settings.patternScale * 1.2)) {
      layerCtx.beginPath();
      layerCtx.moveTo(width * 0.1, y);
      layerCtx.lineTo(width * 0.9, y + Math.sin(y * 0.02) * settings.strokeWidth * 0.24);
      layerCtx.stroke();
    }
    layerCtx.restore();
  } else if (settings.strokeMode === "dotted") {
    const dots = document.createElement("canvas");
    dots.width = layer.width;
    dots.height = layer.height;
    const dCtx = dots.getContext("2d");
    dCtx.fillStyle = "#000";
    const step = Math.max(6, settings.patternScale * 0.85);
    for (let y = 0; y < dots.height; y += step) {
      for (let x = 0; x < dots.width; x += step) {
        dCtx.beginPath();
        dCtx.arc(x, y, Math.max(1.8, step * 0.24), 0, Math.PI * 2);
        dCtx.fill();
      }
    }
    layerCtx.globalCompositeOperation = "destination-in";
    layerCtx.drawImage(dots, 0, 0);
    layerCtx.globalCompositeOperation = "source-over";
  } else if (settings.strokeMode === "broken") {
    layerCtx.save();
    layerCtx.globalCompositeOperation = "destination-out";
    layerCtx.globalAlpha = 0.8;
    for (let i = 0; i < 86; i += 1) {
      const x = smoothNoise(i * 3.9) * layer.width;
      const y = smoothNoise(i * 6.5) * layer.height;
      const w = settings.patternScale * (0.25 + smoothNoise(i * 2.2) * 1.8);
      const h = Math.max(1, settings.patternScale * (0.08 + smoothNoise(i * 5.1) * 0.36));
      layerCtx.save();
      layerCtx.translate(x, y);
      layerCtx.rotate((smoothNoise(i * 7.1) - 0.5) * 1.2);
      layerCtx.fillRect(0, 0, w, h);
      layerCtx.restore();
    }
    layerCtx.restore();
  } else if (settings.strokeMode === "tube") {
    const glow = document.createElement("canvas");
    glow.width = layer.width;
    glow.height = layer.height;
    const gCtx = glow.getContext("2d");
    gCtx.filter = `blur(${Math.max(2, settings.strokeWidth * 0.34)}px)`;
    gCtx.drawImage(layer, 0, 0);
    gCtx.filter = "none";
    gCtx.globalCompositeOperation = "source-atop";
    gCtx.fillStyle = rgba(settings.meshColor, 0.55);
    gCtx.fillRect(0, 0, glow.width, glow.height);
    layerCtx.globalCompositeOperation = "destination-over";
    layerCtx.drawImage(glow, 0, 0);
    layerCtx.globalCompositeOperation = "source-over";
  } else if (settings.strokeMode === "ribbon") {
    layerCtx.save();
    layerCtx.globalCompositeOperation = "source-atop";
    layerCtx.strokeStyle = rgba(settings.meshColor, 0.56);
    layerCtx.lineWidth = Math.max(1, settings.patternScale * 0.16);
    for (let y = height * 0.18; y < height * 0.86; y += Math.max(8, settings.patternScale * 0.75)) {
      layerCtx.beginPath();
      layerCtx.moveTo(width * 0.08, y);
      layerCtx.bezierCurveTo(width * 0.32, y - settings.strokeWidth, width * 0.64, y + settings.strokeWidth, width * 0.92, y);
      layerCtx.stroke();
    }
    layerCtx.restore();
  } else if (settings.strokeMode === "boxed") {
    layerCtx.save();
    layerCtx.globalCompositeOperation = "source-atop";
    layerCtx.strokeStyle = rgba(settings.meshColor, 0.68);
    layerCtx.lineWidth = Math.max(1, settings.patternScale * 0.09);
    for (let i = 0; i < 28; i += 1) {
      const x = width * (0.08 + smoothNoise(i * 2.3) * 0.78);
      const y = height * (0.12 + smoothNoise(i * 5.7) * 0.72);
      const w = settings.patternScale * (1.2 + smoothNoise(i * 4.1) * 5.2);
      const h = settings.patternScale * (0.8 + smoothNoise(i * 7.1) * 3.5);
      layerCtx.strokeRect(x, y, w, h);
    }
    layerCtx.restore();
  }

  tintCache.set(key, layer);
  return layer;
}

function splitMicroText(text) {
  const parts = text
    .split(/[\/,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length ? parts : ["boot_fail_retry_sequence", "data_wave_echo_noise", "system.loop.active"];
}

function editionLabel(settings) {
  return String(settings.editionText || "HWF.EDITION").trim() || "HWF.EDITION";
}

function drawBrokenLine(targetCtx, x1, y1, x2, y2, segments, jitter = 0) {
  for (let i = 0; i < segments; i += 1) {
    if (i % 3 === 1) continue;
    const t0 = i / segments;
    const t1 = Math.min(1, (i + 0.7) / segments);
    targetCtx.beginPath();
    targetCtx.moveTo(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0 + (smoothNoise(i * 4.2) - 0.5) * jitter);
    targetCtx.lineTo(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1 + (smoothNoise(i * 6.4) - 0.5) * jitter);
    targetCtx.stroke();
  }
}

function drawSecurityReferenceOverlay(targetCtx, settings, width, height, density, lineWork) {
  const left = width * 0.075;
  const top = height * 0.16;
  const bottom = height * 0.79;

  targetCtx.save();
  targetCtx.lineWidth = Math.max(1, settings.patternScale * 0.075);
  targetCtx.strokeStyle = rgba(settings.strokeColor, 0.48 + density * 0.16);
  targetCtx.fillStyle = rgba(settings.strokeColor, 0.78);
  targetCtx.textBaseline = "top";

  if (settings.techBoxes || density > 0.18) {
    const boxes = [
      [0.072, 0.17, 0.18, 0.2],
      [0.19, 0.12, 0.21, 0.19],
      [0.31, 0.21, 0.17, 0.21],
      [0.43, 0.32, 0.13, 0.24],
      [0.58, 0.11, 0.22, 0.23],
      [0.7, 0.2, 0.16, 0.3],
      [0.82, 0.18, 0.14, 0.24],
    ];
    boxes.forEach(([x, y, w, h], index) => {
      targetCtx.globalAlpha = 0.42 + density * 0.28;
      targetCtx.strokeRect(width * x, height * y, width * w, height * h);
      if (index === 1 || index === 5) {
        targetCtx.globalAlpha = 0.5 + density * 0.22;
        targetCtx.fillRect(width * (x + 0.015), height * (y - 0.012), width * w * 0.58, Math.max(3, settings.patternScale * 0.18));
      }
    });
  }

  if (settings.lineWork || lineWork > 0.08) {
    targetCtx.globalAlpha = 0.45 + lineWork * 0.28;
    targetCtx.strokeStyle = rgba(settings.strokeColor, 0.52);
    drawBrokenLine(targetCtx, width * 0.1, height * 0.49, width * 0.57, height * 0.52, 10, settings.patternScale * 0.16);
    drawBrokenLine(targetCtx, width * 0.54, height * 0.32, width * 0.66, height * 0.16, 7, settings.patternScale * 0.24);
    drawBrokenLine(targetCtx, width * 0.71, height * 0.53, width * 0.92, height * 0.56, 8, settings.patternScale * 0.18);
    targetCtx.beginPath();
    for (let i = 0; i < 4; i += 1) {
      targetCtx.ellipse(width * 0.83, height * (0.61 + i * 0.011), width * (0.042 + i * 0.01), height * 0.012, -0.06, 0, Math.PI * 2);
    }
    targetCtx.stroke();
  }

  if (settings.codeLines) {
    const lines = splitMicroText(settings.microText);
    targetCtx.globalAlpha = 0.78;
    targetCtx.fillStyle = rgba(settings.strokeColor, 0.78);
    targetCtx.font = `${Math.max(10, settings.fontSize * 0.086)}px "Courier New", monospace`;
    lines.slice(0, 6).forEach((line, index) => {
      const label = `[${String(index + 1).padStart(2, "0")}] ${line}`;
      targetCtx.fillText(label.slice(0, 44), left, bottom - (6 - index) * settings.fontSize * 0.105);
    });
  }

  if (settings.badges) {
    targetCtx.globalAlpha = 0.86;
    targetCtx.fillStyle = rgba(settings.strokeColor, 0.82);
    targetCtx.font = `${Math.max(18, settings.fontSize * 0.145)}px Arial, sans-serif`;
    targetCtx.fillText(editionLabel(settings), width * 0.7, height * 0.69);
  }

  if (settings.registrationMarks) {
    targetCtx.globalAlpha = 0.92;
    targetCtx.fillStyle = rgba(settings.strokeColor, 0.94);
    targetCtx.beginPath();
    targetCtx.arc(width * 0.52, top * 0.72, Math.max(9, settings.patternScale * 0.72), 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalCompositeOperation = "destination-out";
    targetCtx.beginPath();
    targetCtx.arc(width * 0.52, top * 0.72, Math.max(5, settings.patternScale * 0.42), 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.globalCompositeOperation = "source-over";
    targetCtx.fillStyle = rgba(settings.strokeColor, 0.72);
    targetCtx.fillRect(width * 0.49, height * 0.76, width * 0.06, Math.max(2, settings.patternScale * 0.1));
  }

  targetCtx.restore();
}

function getAnnotationCanvas(settings) {
  if (settings.lettersOnly) return null;

  const enabled =
    settings.overlayDensity > 0 ||
    settings.lineWork > 0 ||
    settings.techBoxes ||
    settings.codeLines ||
    settings.browserStrip ||
    settings.badges ||
    settings.registrationMarks;
  if (!enabled) return null;

  const key = `anno-${settings.layoutMode}-${settings.editionText}-${settings.microText}-${settings.overlayDensity}-${settings.lineWork}-${settings.techBoxes}-${settings.codeLines}-${settings.browserStrip}-${settings.badges}-${settings.registrationMarks}-${settings.strokeColor}-${settings.meshColor}-${settings.shadowColor}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const aCtx = layer.getContext("2d");
  const w = layer.width;
  const h = layer.height;
  const density = settings.overlayDensity / 100;
  const lineWork = settings.lineWork / 100;
  const left = w * 0.12;
  const right = w * 0.88;
  const top = h * 0.2;
  const bottom = h * 0.79;

  aCtx.clearRect(0, 0, w, h);
  aCtx.lineWidth = Math.max(1.2, settings.patternScale * 0.08);
  aCtx.strokeStyle = rgba(settings.strokeColor, 0.7);
  aCtx.fillStyle = rgba(settings.strokeColor, 0.72);
  aCtx.font = `${Math.max(10, settings.fontSize * 0.095)}px "Courier New", monospace`;
  aCtx.textBaseline = "top";

  if (settings.layoutMode === "security") {
    drawSecurityReferenceOverlay(aCtx, settings, w, h, density, lineWork);
    aCtx.globalAlpha = 1;
    tintCache.set(key, layer);
    return layer;
  }

  if (settings.techBoxes || density > 0.25) {
    const count = Math.round(5 + density * 13);
    for (let i = 0; i < count; i += 1) {
      const x = left + smoothNoise(i * 3.1) * (right - left) * 0.85;
      const y = top + smoothNoise(i * 4.9) * (bottom - top) * 0.78;
      const bw = w * (0.07 + smoothNoise(i * 6.8) * 0.18);
      const bh = h * (0.035 + smoothNoise(i * 8.7) * 0.11);
      aCtx.globalAlpha = 0.34 + density * 0.34;
      aCtx.strokeRect(x, y, bw, bh);
      if (i % 4 === 0) {
        aCtx.fillRect(x + 4, y - 3, bw * 0.55, Math.max(3, settings.patternScale * 0.16));
      }
    }
  }

  if (settings.lineWork || lineWork > 0.1) {
    aCtx.globalAlpha = 0.55 + lineWork * 0.35;
    aCtx.strokeStyle = settings.meshColor;
    const count = Math.round(6 + lineWork * 22);
    for (let i = 0; i < count; i += 1) {
      const y = top + smoothNoise(i * 2.5) * (bottom - top);
      const x1 = left + smoothNoise(i * 3.4) * w * 0.28;
      const x2 = right - smoothNoise(i * 7.4) * w * 0.24;
      drawBrokenLine(aCtx, x1, y, x2, y + (smoothNoise(i * 9.1) - 0.5) * h * 0.06, 8, settings.patternScale * 0.32);
    }
  }

  if (settings.codeLines) {
    const lines = splitMicroText(settings.microText);
    aCtx.globalAlpha = 0.82;
    aCtx.fillStyle = rgba(settings.strokeColor, 0.78);
    lines.slice(0, 7).forEach((line, index) => {
      const label = `(${String(index + 1).padStart(2, "0")}) ${line}`;
      aCtx.fillText(label.slice(0, 42), left * 0.78, bottom - (lines.length - index) * settings.fontSize * 0.13);
    });
  }

  if (settings.browserStrip) {
    const stripX = left * 0.7;
    const stripY = bottom + h * 0.02;
    const stripW = w * 0.72;
    const stripH = Math.max(28, h * 0.075);
    aCtx.globalAlpha = 0.92;
    aCtx.fillStyle = rgba(settings.shadowColor, 0.52);
    aCtx.fillRect(stripX, stripY, stripW, stripH);
    aCtx.fillStyle = rgba(settings.meshColor, 0.82);
    aCtx.fillRect(stripX, stripY, stripW, stripH * 0.22);
    aCtx.strokeStyle = rgba(settings.strokeColor, 0.8);
    aCtx.strokeRect(stripX, stripY, stripW, stripH);
    aCtx.fillStyle = rgba(settings.fillColor, 0.88);
    aCtx.font = `${Math.max(10, settings.fontSize * 0.075)}px "Courier New", monospace`;
    aCtx.fillText(`Post   Digital   Net.art   ${editionLabel(settings)}`, stripX + 8, stripY + 4);
    aCtx.fillStyle = rgba(settings.strokeColor, 0.82);
    aCtx.fillText("verification_code / simulated-ui / captcha-noise", stripX + 8, stripY + stripH * 0.46);
  }

  if (settings.badges) {
    const labels = [editionLabel(settings), "SYS_OK", "DATA_NOISE", "BOOT_SEQ"];
    aCtx.font = `${Math.max(12, settings.fontSize * 0.11)}px "Arial Black", sans-serif`;
    labels.forEach((label, index) => {
      const x = right - w * (0.26 - index * 0.015);
      const y = top + index * h * 0.1 + smoothNoise(index * 8) * 12;
      const tw = aCtx.measureText(label).width + 14;
      aCtx.globalAlpha = 0.78;
      aCtx.strokeStyle = index % 2 ? settings.meshColor : settings.strokeColor;
      aCtx.strokeRect(x, y, tw, Math.max(20, settings.fontSize * 0.16));
      aCtx.fillStyle = rgba(index % 2 ? settings.meshColor : settings.strokeColor, 0.82);
      aCtx.fillText(label, x + 7, y + 4);
    });
  }

  if (settings.registrationMarks) {
    aCtx.globalAlpha = 0.85;
    aCtx.strokeStyle = rgba(settings.strokeColor, 0.8);
    const marks = [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
      [w * 0.5, top * 0.72],
    ];
    marks.forEach(([x, y], index) => {
      aCtx.beginPath();
      aCtx.arc(x, y, 8 + (index % 2) * 4, 0, Math.PI * 2);
      aCtx.stroke();
      aCtx.beginPath();
      aCtx.moveTo(x - 18, y);
      aCtx.lineTo(x + 18, y);
      aCtx.moveTo(x, y - 18);
      aCtx.lineTo(x, y + 18);
      aCtx.stroke();
    });
  }

  aCtx.globalAlpha = 1;
  tintCache.set(key, layer);
  return layer;
}

function getCompositeTextCanvas(settings) {
  const key = `composite-${settings.lettersOnly}-${settings.fillMode}-${settings.fillAlpha}-${settings.strokeMode}-${settings.strokeAlign}-${settings.outlineLayers}-${settings.outlineGap}-${settings.textureMode}-${settings.textureAmount}-${settings.dotBodyMode}-${settings.dotSize}-${settings.dotSpacing}-${settings.dotDropout}-${settings.dotJitter}-${settings.fillColor}-${settings.meshColor}-${settings.shadowColor}-${settings.strokeColor}-${settings.patternScale}-${settings.strokeWidth}-${settings.strokeOffset}-${settings.inlineCut}-${settings.holePunch}-${settings.pixelate}-${settings.roughen}-${settings.edgeImpulse}-${settings.edgeClump}-${settings.edgeDotSize}-${settings.edgeSpread}-${settings.edgeBreak}-${settings.overlayDensity}-${settings.lineWork}-${settings.techBoxes}-${settings.codeLines}-${settings.browserStrip}-${settings.badges}-${settings.registrationMarks}-${settings.layoutMode}-${settings.editionText}-${settings.microText}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const layerCtx = layer.getContext("2d");
  const outline = getOutlineCanvas(settings);
  const fill = getStyledTextCanvas(settings);
  const clump = getClumpedTextCanvas(settings);
  const impulse = settings.edgeClump > 55 ? null : getImpulseEdgeCanvas(settings);
  const annotation = getAnnotationCanvas(settings);

  layerCtx.clearRect(0, 0, layer.width, layer.height);
  if (outline) layerCtx.drawImage(outline, 0, 0);
  if (clump) {
    layerCtx.globalAlpha = Math.max(0.18, 1 - settings.edgeClump / 115);
    layerCtx.drawImage(fill, 0, 0);
    layerCtx.globalAlpha = 1;
    layerCtx.drawImage(clump, 0, 0);
  } else {
    layerCtx.drawImage(fill, 0, 0);
  }
  if (impulse) layerCtx.drawImage(impulse, 0, 0);
  if (annotation) layerCtx.drawImage(annotation, 0, 0);

  tintCache.set(key, layer);
  return layer;
}

function getReadableTopTextCanvas(settings) {
  return getCompositeTextCanvas({
    ...settings,
    fillMode: "solid",
    fillAlpha: Math.max(92, settings.fillAlpha || 100),
    textureMode: "none",
    textureAmount: 0,
    pixelate: 1,
    roughen: 0,
    inlineCut: 0,
    holePunch: 0,
    strokeAlign: "outside",
    strokeBreak: 0,
    outlineLayers: Math.min(Math.max(1, settings.outlineLayers || 1), 2),
    outlineGap: Math.min(settings.outlineGap || 0, 6),
    overlayDensity: 0,
    lineWork: 0,
    techBoxes: false,
    codeLines: false,
    browserStrip: false,
    badges: false,
    registrationMarks: false,
    edgeImpulse: 0,
    edgeClump: 0,
    edgeBreak: 0,
  });
}

// Returns a single composite canvas. When the keyframe morph is mid-blend
// AND the two snapshots have different mode strings (fillMode, strokeMode,
// textureMode, filterMode, dotBodyMode, layoutMode, electricMode, impulseMode,
// threeMode), we render the composite twice — once with A's modes, once with
// B's — and cross-fade them by alpha (1-t / t). This is what makes the morph
// smoothly transition effects, not just numeric values.
function getMorphedTextLayer(settings) {
  if (!settings.morphActive || !settings.morphFromModes || !settings.morphToModes) {
    return getCompositeTextCanvas(settings);
  }
  // Skip cross-fade if both ends use the same modes — single composite is enough.
  const fromM = settings.morphFromModes;
  const toM = settings.morphToModes;
  const sameModes = Object.keys(fromM).every((k) => fromM[k] === toM[k] || (fromM[k] == null && toM[k] == null));
  if (sameModes) return getCompositeTextCanvas(settings);

  const t = settings.morphT;
  // Build two virtual settings that override the mode strings only — all
  // numeric / color values stay as the already-interpolated values.
  const settingsA = { ...settings };
  const settingsB = { ...settings };
  Object.keys(fromM).forEach((k) => {
    if (fromM[k] != null) settingsA[k] = fromM[k];
    if (toM[k] != null) settingsB[k] = toM[k];
  });
  const layerA = getCompositeTextCanvas(settingsA);
  const layerB = getCompositeTextCanvas(settingsB);

  const merged = document.createElement("canvas");
  merged.width = layerA.width;
  merged.height = layerA.height;
  const mergedCtx = merged.getContext("2d");
  mergedCtx.globalAlpha = 1 - t;
  mergedCtx.drawImage(layerA, 0, 0);
  mergedCtx.globalAlpha = t;
  mergedCtx.drawImage(layerB, 0, 0);
  mergedCtx.globalAlpha = 1;
  return merged;
}

function baseQuad(width, height, settings, layer = {}) {
  const marginX = width * 0.04;
  const marginY = height * 0.03;
  const bounds = {
    x: marginX,
    y: marginY,
    w: width - marginX * 2,
    h: height - marginY * 2,
  };
  const offsetX = layer.x || 0;
  const offsetY = layer.y || 0;
  const depthX = ((layer.depth || 0) * settings.depth) / 130;
  const depthY = ((layer.depthY || 0) * settings.depth) / 130;

  const handles = settings.handles || state.handles;
  return handles.map((handle, index) => {
    const cornerPull = index === 1 || index === 2 ? depthX : -depthX * 0.35;
    return {
      x: bounds.x + handle.x * bounds.w + offsetX + cornerPull,
      y: bounds.y + handle.y * bounds.h + offsetY + depthY,
    };
  });
}

function bilerp(quad, u, v) {
  const top = lerpPoint(quad[0], quad[1], u);
  const bottom = lerpPoint(quad[3], quad[2], u);
  return lerpPoint(top, bottom, v);
}

function lerpPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function electricActive(settings) {
  return settings.electricMode && settings.electricMode !== "off";
}

function electricModeMatches(settings, ...modes) {
  return electricActive(settings) && (settings.electricMode === "full" || modes.includes(settings.electricMode));
}

function mapPoint(u, v, quad, settings, layer = {}) {
  const p = bilerp(quad, u, v);
  const centeredX = u - 0.5;
  const centeredY = v - 0.5;
  const charPhase = Number(settings.charPhase || 0) / 360;
  const phase = (layer.phase || 0) + (settings.motionPhase || 0) + charPhase;
  const wave = Math.sin((u * settings.frequency + phase) * Math.PI * 2);
  const cross = Math.cos((v * 1.8 + u * 0.35 + phase) * Math.PI * 2);
  const twist = (centeredX * centeredY * settings.twist) / 42;
  const pinch = (1 - Math.abs(centeredX) * 2) * centeredY * settings.pinch * 0.42;
  const shear = centeredY * settings.shear * 0.56;
  const jitterSeed = Math.floor(u * 31) * 13 + Math.floor(v * 17) * 7 + 2;
  const jitter = (smoothNoise(jitterSeed) - 0.5) * settings.jitter * (layer.jitter || 1);
  const trail = (layer.trail || 0) * settings.trail;
  const radial = Math.max(0, 1 - Math.hypot(centeredX * 2, centeredY * 2));
  const sliceBand = Math.floor(v * 9 + phase * 3);
  const sliceOffset = (sliceBand % 2 === 0 ? 1 : -1) * settings.slice * 0.48;
  const arc = (centeredX * centeredX - 0.2) * settings.arc;
  const ripple = Math.sin((Math.hypot(centeredX, centeredY) * 9 + phase * 2) * Math.PI) * settings.ripple * radial;
  const blockBand = Math.floor(v * 7 + smoothNoise(Math.floor(u * 5) + 11) * 2);
  const blockShift = (blockBand % 2 ? -1 : 1) * settings.blockShift * (0.18 + Math.abs(centeredY) * 0.34);
  const fish = settings.fisheye / 120;
  const fishX = centeredX * radial * fish * 86;
  const fishY = centeredY * radial * fish * 62;
  const impulseVector = settings.vectorPull * (0.22 + u * 0.78) * (0.35 + radial * 0.9);
  const fan = settings.fanWarp * centeredY * (0.25 + Math.abs(centeredY) * 1.15);
  const electricAmount = electricActive(settings) ? settings.electricVoltage / 100 : 0;
  const electricPhase = (settings.motionPhase || 0) * Math.PI * 2;
  const electricWave = Math.sin((u * settings.electricFrequency + v * 0.8) * Math.PI * 2 + electricPhase);
  const electricBand = Math.floor(v * Math.max(3, settings.electricFrequency));
  const electricGate = electricBand % 2 ? -1 : 1;

  let x =
    p.x +
    shear +
    cross * settings.twist * 0.05 +
    jitter +
    trail * (0.72 + centeredX) +
    centeredX * radial * settings.bulge * 1.55 +
    centeredX * centeredY * settings.perspective * 1.55 +
    sliceOffset * (0.25 + Math.abs(centeredY)) +
    ripple * centeredX * 1.2 +
    blockShift +
    fishX +
    impulseVector +
    fan +
    arc * centeredY * 0.22 +
    Math.cos((phase + v) * Math.PI * 2) * (settings.motionOrbitX || 0) +
    (layer.xDrift || 0);
  let y =
    p.y +
    wave * settings.wave * (0.5 + Math.abs(centeredY) * 0.85) +
    twist +
    pinch +
    jitter * 0.34 +
    centeredY * radial * settings.bulge * 1.05 +
    ripple * centeredY +
    fishY +
    impulseVector * centeredY * -0.26 +
    settings.fanWarp * centeredX * centeredY * 0.28 +
    arc +
    centeredY * centeredX * settings.perspective * 0.62 +
    Math.sin((v * 10 + phase) * Math.PI) * settings.slice * 0.12 +
    Math.sin((phase + u) * Math.PI * 2) * (settings.motionOrbitY || 0) +
    (layer.yDrift || 0);

  if (electricModeMatches(settings, "scope", "current", "hum", "overload", "pcb")) {
    y += electricWave * settings.electricCurrent * 0.18 * electricAmount;
    x += Math.cos((v * settings.electricFrequency + phase) * Math.PI * 2) * settings.electricCurrent * 0.06 * electricAmount;
  }

  if (electricModeMatches(settings, "magnetic")) {
    const center = bilerp(quad, 0.5, 0.5);
    const dx = x - center.x;
    const dy = y - center.y;
    const field = electricAmount * (0.18 + radial * 0.86);
    const angle = field * 0.32 + Math.sin(electricPhase + radial * 4) * 0.04 * field;
    x = center.x + Math.cos(angle) * dx - Math.sin(angle) * dy;
    y = center.y + Math.sin(angle) * dx + Math.cos(angle) * dy;
  }

  if (electricModeMatches(settings, "hum")) {
    const hum = Math.sin(electricPhase * 0.5 + u * Math.PI * 2) * Math.cos(v * Math.PI * 2);
    x += hum * settings.electricCurrent * 0.16 * electricAmount;
    y += hum * settings.electricCurrent * 0.08 * electricAmount;
  }

  if (electricModeMatches(settings, "overload", "short")) {
    x += electricGate * settings.electricOverload * (0.06 + Math.abs(centeredY) * 0.18) * electricAmount;
    y += (smoothNoise(electricBand * 19 + Math.floor(u * 10) * 7 + Math.floor((settings.motionTime || 0) * 18)) - 0.5) * settings.electricOverload * 0.14 * electricAmount;
  }

  if (electricModeMatches(settings, "iontrail")) {
    const lane = Math.floor(v * Math.max(5, settings.electricFrequency * 0.9));
    const laneGate = lane % 2 ? -1 : 1;
    const packet = Math.sin((u * 5.2 + phase * 1.8 + lane * 0.17) * Math.PI * 2);
    x += packet * settings.electricCurrent * 0.12 * electricAmount;
    y += laneGate * Math.max(0, Math.abs(packet) - 0.35) * settings.electricVoltage * 0.08 * electricAmount;
  }

  if (electricModeMatches(settings, "busgrid")) {
    const col = Math.floor(u * 10);
    const row = Math.floor(v * 6);
    const stepGate = (col + row) % 2 ? -1 : 1;
    x += stepGate * settings.electricTraces * 0.08 * electricAmount;
    y += (row % 2 ? -1 : 1) * settings.electricVoltage * 0.045 * electricAmount;
  }

  if (electricModeMatches(settings, "corona")) {
    const center = bilerp(quad, 0.5, 0.5);
    const dx = x - center.x;
    const dy = y - center.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const pulse = 0.6 + Math.sin(electricPhase + distance * 0.018) * 0.4;
    const force = (settings.electricStatic + settings.electricVoltage * 0.35) * 0.12 * electricAmount * pulse;
    x += (dx / distance) * force;
    y += (dy / distance) * force;
  }

  const characterMode = settings.charMode || "off";
  if (settings.charSignalTear > 0 || characterMode === "signalstairs" || characterMode === "electricbody") {
    const tearAmount = settings.charSignalTear + (characterMode === "signalstairs" ? 38 : 0) + (characterMode === "electricbody" ? 24 : 0);
    const lanes = 7 + Math.round(tearAmount / 24);
    const lane = Math.floor(v * lanes + phase * (settings.motionSmooth ? 0.65 : 2.4));
    const laneNoise = smoothNoise(lane * 17.3 + Math.floor(u * 5) * 5.7);
    const laneGate = lane % 2 ? -1 : 1;
    const packet = Math.max(0, Math.sin((u * 3.5 + lane * 0.19 + phase * 1.2) * Math.PI * 2));
    const stairs = characterMode === "signalstairs" ? Math.round(u * 9) / 9 - u : 0;
    x += laneGate * (laneNoise - 0.34) * tearAmount * (0.22 + Math.abs(centeredY) * 0.82);
    y += stairs * tearAmount * 0.62 + packet * tearAmount * 0.035 * laneGate;
  }

  if (settings.audioShock > 0.001) {
    const dist = Math.hypot(centeredX * 2, centeredY * 2);
    const ring = Math.exp(-Math.abs(dist - (settings.audioBeatPhase || 0) * 1.55) * 4.8);
    const shock = settings.audioShock * ring;
    const angular = Math.sin((u * 5.5 + v * 2.2 + (settings.audioBeatPhase || 0)) * Math.PI * 2);
    x += centeredX * shock * 88 + angular * shock * settings.audioContourAmountLive * 10;
    y += centeredY * shock * 62 + Math.cos(angular * Math.PI) * shock * settings.audioContourAmountLive * 7;
  }

  if (settings.orbitWarp || settings.tunnelWarp) {
    const center = bilerp(quad, 0.5, 0.5);
    const dx = x - center.x;
    const dy = y - center.y;
    const orbitAngle = (settings.orbitWarp / 220) * (radial + Math.abs(centeredX) * 0.45) + phase * settings.orbitWarp * 0.0008;
    const tunnelScale = 1 + (settings.tunnelWarp / 210) * radial * (0.65 + u * 0.9);
    const rotatedX = Math.cos(orbitAngle) * dx - Math.sin(orbitAngle) * dy;
    const rotatedY = Math.sin(orbitAngle) * dx + Math.cos(orbitAngle) * dy;
    x = center.x + rotatedX * tunnelScale;
    y = center.y + rotatedY * (1 + (tunnelScale - 1) * 0.62);
  }

  if (settings.spin) {
    const center = bilerp(quad, 0.5, 0.5);
    const angle = ((settings.spin * Math.PI) / 180) * (centeredX + centeredY) * 0.9;
    const dx = x - center.x;
    const dy = y - center.y;
    x = center.x + Math.cos(angle) * dx - Math.sin(angle) * dy;
    y = center.y + Math.sin(angle) * dx + Math.cos(angle) * dy;
  }

  const motionJitter = settings.motionJitter || 0;
  if (motionJitter) {
    x += (smoothNoise(Math.floor(u * 30) + Math.floor(v * 18) * 11 + Math.floor(settings.motionTime * 30)) - 0.5) * motionJitter;
    y += (smoothNoise(Math.floor(u * 24) + Math.floor(v * 22) * 13 + Math.floor(settings.motionTime * 27)) - 0.5) * motionJitter;
  }

  if (settings.motionScanOffset) {
    const scanBand = Math.floor((v + phase * 0.7) * 18);
    x += (scanBand % 2 ? -1 : 1) * settings.motionScanOffset * (0.4 + Math.abs(centeredY));
  }

  if (settings.motionActive && settings.impulseJump > 0) {
    const jumpBand = Math.floor(v * (6 + settings.impulseJump * 0.065));
    if (settings.motionSmooth) {
      const phaseTime = settings.motionTime || 0;
      x += Math.sin(phaseTime * 4.2 + jumpBand * 1.7) * settings.impulseJump * (jumpBand % 2 ? -0.055 : 0.055);
      y += Math.cos(phaseTime * 3.4 + jumpBand * 2.1) * settings.impulseJump * 0.026;
    } else {
      const jumpTick = Math.floor((settings.motionTime || 0) * (5 + settings.impulseJump * 0.045));
      const gate = smoothNoise(jumpTick * 9.7 + jumpBand * 3.1);
      if (gate > 0.28) {
        x += (gate - 0.5) * settings.impulseJump * (jumpBand % 2 ? -0.22 : 0.22);
        y += (smoothNoise(jumpTick * 13.2 + jumpBand) - 0.5) * settings.impulseJump * 0.08;
      }
    }
  }

  if (settings.motionCellJitter) {
    const cell = cellAtUV(u, v);
    const seed = cell.col * 17 + cell.row * 29 + Math.floor((settings.motionTime || 0) * 12);
    x += (smoothNoise(seed) - 0.5) * settings.motionCellJitter;
    y += (smoothNoise(seed + 11) - 0.5) * settings.motionCellJitter;
  }

  if (settings.motionMelt) {
    const melt = Math.pow(clamp01(v), 1.45) * (0.35 + smoothNoise(Math.floor(u * 12) + 22) * 0.9);
    y += melt * settings.motionMelt;
    x += Math.sin((v * 5 + phase) * Math.PI * 2) * melt * settings.motionMelt * 0.22;
  }

  if (settings.charCoreLock > 0 && characterMode !== "typequake") {
    const lock = clamp01(settings.charCoreLock / 100);
    const edgeFreedom = Math.max(Math.abs(centeredX) * 2, Math.abs(centeredY) * 2);
    const freedom = Math.min(1, (1 - lock * 0.92) + edgeFreedom * lock * 0.92);
    x = lerpValue(p.x, x, freedom);
    y = lerpValue(p.y, y, freedom);
  }

  if (settings.motionScale && Math.abs(settings.motionScale - 1) > 0.0001) {
    const center = bilerp(quad, 0.5, 0.5);
    x = center.x + (x - center.x) * settings.motionScale;
    y = center.y + (y - center.y) * settings.motionScale;
  }

  let point = applyBrushField({ x, y }, u, v, quad, settings);
  point = applyCellEditToPoint(point, u, v, quad, settings);
  return applyPinField(point, u, v, quad, settings);
}

function drawTriangle(image, src, dst, targetCtx = ctx) {
  const [s0, s1, s2] = src;
  const [d0, d1, d2] = dst;
  const denom = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
  if (Math.abs(denom) < 0.0001) return;

  const a =
    (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) /
    denom;
  const b =
    (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) /
    denom;
  const c =
    (s0.x * (d1.x - d2.x) + s1.x * (d2.x - d0.x) + s2.x * (d0.x - d1.x)) /
    denom;
  const d =
    (s0.x * (d1.y - d2.y) + s1.x * (d2.y - d0.y) + s2.x * (d0.y - d1.y)) /
    denom;
  const e =
    (s0.x * (s1.y * d2.x - s2.y * d1.x) +
      s1.x * (s2.y * d0.x - s0.y * d2.x) +
      s2.x * (s0.y * d1.x - s1.y * d0.x)) /
    denom;
  const f =
    (s0.x * (s1.y * d2.y - s2.y * d1.y) +
      s1.x * (s2.y * d0.y - s0.y * d2.y) +
      s2.x * (s0.y * d1.y - s1.y * d0.y)) /
    denom;

  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.moveTo(d0.x, d0.y);
  targetCtx.lineTo(d1.x, d1.y);
  targetCtx.lineTo(d2.x, d2.y);
  targetCtx.closePath();
  targetCtx.clip();
  targetCtx.transform(a, b, c, d, e, f);
  targetCtx.drawImage(image, 0, 0);
  targetCtx.restore();
}

function drawWarpedImage(image, settings, layer = {}) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const quad = baseQuad(width, height, settings, layer);
  const liveMotion = state.motion.playing && !isExporting;
  const motionQuality = settings.motionQuality || "balanced";
  const liveQuality = motionQuality === "full" ? 0.34 : motionQuality === "performance" ? 0.055 : 0.11;
  const quality = isExporting ? exportQualityFactor() : liveMotion ? liveQuality : 0.86;
  const minCols = liveMotion ? CELL_COLS * 2 : CELL_COLS * 4;
  const minRows = liveMotion ? CELL_ROWS + 2 : CELL_ROWS * 3;
  const cols = Math.max(minCols, Math.round((width < 560 ? 28 : 42) * quality));
  const rows = Math.max(minRows, Math.round((height < 520 ? 15 : 20) * quality));
  const sw = image.width;
  const sh = image.height;
  ctx.globalAlpha = layer.alpha ?? 1;
  ctx.globalCompositeOperation = layer.blend || "source-over";

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const u0 = col / cols;
      const u1 = (col + 1) / cols;
      const v0 = row / rows;
      const v1 = (row + 1) / rows;
      const sx0 = u0 * sw;
      const sx1 = u1 * sw;
      const sy0 = v0 * sh;
      const sy1 = v1 * sh;
      const p00 = mapPoint(u0, v0, quad, settings, layer);
      const p10 = mapPoint(u1, v0, quad, settings, layer);
      const p11 = mapPoint(u1, v1, quad, settings, layer);
      const p01 = mapPoint(u0, v1, quad, settings, layer);

      drawTriangle(
        image,
        [
          { x: sx0, y: sy0 },
          { x: sx1, y: sy0 },
          { x: sx1, y: sy1 },
        ],
        [p00, p10, p11],
      );
      drawTriangle(
        image,
        [
          { x: sx0, y: sy0 },
          { x: sx1, y: sy1 },
          { x: sx0, y: sy1 },
        ],
        [p00, p11, p01],
      );
    }
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function threeWarpEnabled(settings) {
  return settings.threeMode && settings.threeMode !== "none" && window.THREE;
}

function ensureThreeRenderer(width, height) {
  if (!window.THREE) return false;
  if (!threeRenderer) {
    try {
      threeRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      threeRenderer.setClearColor(0x000000, 0);
      threeScene = new THREE.Scene();
      threeCamera = new THREE.PerspectiveCamera(2 * Math.atan(height / 2 / 900) * (180 / Math.PI), width / height, 1, 2400);
      threeCamera.position.set(0, 0, 900);
      threeCamera.lookAt(0, 0, 0);
      threeTexture = new THREE.CanvasTexture(offscreen);
      threeTexture.minFilter = THREE.LinearFilter;
      threeTexture.magFilter = THREE.LinearFilter;
      threeTexture.flipY = false;
      const material = new THREE.MeshStandardMaterial({
        map: threeTexture,
        transparent: true,
        alphaTest: 0.01,
        depthTest: false,
        roughness: 0.5,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      threeMesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      threeAmbientLight = new THREE.AmbientLight(0xffffff, 0.82);
      threeKeyLight = new THREE.DirectionalLight(0xffffff, 0.72);
      threeKeyLight.position.set(-260, 240, 720);
      threeScene.add(threeAmbientLight);
      threeScene.add(threeKeyLight);
      threeScene.add(threeMesh);
    } catch (error) {
      console.warn("Three.js renderer unavailable", error);
      threeRenderer = null;
      return false;
    }
  }

  if (threeRenderer.domElement.width !== width || threeRenderer.domElement.height !== height) {
    threeRenderer.setSize(width, height, false);
    threeCamera.aspect = width / Math.max(1, height);
    threeCamera.fov = 2 * Math.atan(height / 2 / 900) * (180 / Math.PI);
    threeCamera.updateProjectionMatrix();
  }
  return true;
}

function threeDeformedPoint(u, v, basePoint, quad, settings, layer, width, height) {
  const mode = settings.threeMode;
  const centeredX = u - 0.5;
  const centeredY = v - 0.5;
  const phase = settings.motionPhase || 0;
  let x = basePoint.x;
  let y = basePoint.y;
  let z = 0;

  if (mode === "signal") {
    const track = [-0.22, 0.1, -0.18, 0.16, -0.04, 0.2, -0.12, 0.08, -0.18];
    const band = Math.min(track.length - 1, Math.max(0, Math.floor(u * track.length)));
    const spine = track[band];
    y += spine * settings.threeBend * (0.78 + Math.abs(centeredY) * 0.5);
    x += Math.sin((u * 6.5 + v * 1.2 + phase) * Math.PI) * settings.threeSkew * 0.08;
    z += (Math.sin((u * 3.2 + phase) * Math.PI * 2) * 0.36 + spine) * settings.threeDepth;
  } else if (mode === "ladder") {
    const steps = [-0.24, 0.18, -0.1, 0.26, -0.18, 0.14, -0.04, 0.22, -0.16];
    const band = Math.min(steps.length - 1, Math.max(0, Math.floor(u * steps.length)));
    const offset = steps[band];
    y += offset * settings.threeBend * (0.9 + Math.abs(centeredY) * 0.55);
    x += (band % 2 ? -1 : 1) * settings.threeSkew * (0.04 + Math.abs(centeredY) * 0.1);
    z += offset * settings.threeDepth * 1.15 + Math.sin(v * Math.PI) * settings.threeDepth * 0.12;
  } else if (mode === "magnet") {
    const nodes = [
      [0.16, 0.33],
      [0.34, 0.48],
      [0.52, 0.28],
      [0.68, 0.6],
      [0.86, 0.38],
    ];
    let pull = 0;
    nodes.forEach(([nu, nv], index) => {
      const dx = nu - u;
      const dy = nv - v;
      const influence = Math.exp(-(dx * dx * 22 + dy * dy * 15)) * (0.72 + smoothNoise(index + 3) * 0.28);
      x += dx * width * influence * (settings.threeBend / 420);
      y += dy * height * influence * (settings.threeSkew / 360);
      pull += influence;
    });
    z += (pull - 0.42) * settings.threeDepth * 1.2;
  } else if (mode === "zslant") {
    z += (centeredX * 1.18 - centeredY * 0.42) * settings.threeDepth;
    x += centeredY * settings.threeSkew * 0.45;
    y += centeredX * settings.threeBend * 0.22;
  } else if (mode === "ribbon") {
    const wave = Math.sin((u * 2.4 + phase * 0.6) * Math.PI * 2);
    const cross = Math.cos((v * 1.5 - u * 0.8 + phase) * Math.PI * 2);
    z += wave * settings.threeDepth * (0.38 + Math.abs(centeredY) * 0.9);
    y += wave * settings.threeBend * 0.22;
    x += cross * settings.threeSkew * 0.16;
  } else if (mode === "fold") {
    const hinge = Math.abs(centeredX);
    const side = centeredX < 0 ? -1 : 1;
    z += (0.5 - hinge) * settings.threeDepth * 1.35;
    x += side * hinge * settings.threeSkew * 0.5;
    y += Math.sin((v + hinge) * Math.PI) * settings.threeBend * 0.18;
  } else if (mode === "vortex") {
    const radius = Math.max(0.02, Math.hypot(centeredX, centeredY));
    const influence = Math.max(0, 1 - radius * 1.65);
    const angle = influence * (settings.threeBend / 95) + phase * 0.8;
    const dx = x - width / 2;
    const dy = y - height / 2;
    x = width / 2 + Math.cos(angle) * dx - Math.sin(angle) * dy;
    y = height / 2 + Math.sin(angle) * dx + Math.cos(angle) * dy;
    z += influence * settings.threeDepth - radius * settings.threeSkew * 0.5;
  } else if (mode === "curl") {
    const curl = clamp01((u - 0.08) / 0.92);
    const angle = curl * Math.PI * (0.22 + Math.abs(settings.threeBend) / 180);
    const side = settings.threeBend < 0 ? -1 : 1;
    x += side * Math.sin(angle) * settings.threeSkew * 0.42;
    z += (1 - Math.cos(angle)) * settings.threeDepth * side;
    y += Math.sin(v * Math.PI) * settings.threeBend * 0.12;
  } else if (mode === "slabs") {
    const band = Math.floor(v * 9);
    const gate = band % 2 ? -1 : 1;
    const n = smoothNoise(band * 11 + Math.floor(u * 6) * 7);
    x += gate * settings.threeSkew * (0.08 + n * 0.12);
    y += (n - 0.5) * settings.threeBend * 0.2;
    z += gate * settings.threeDepth * (0.2 + n * 0.7);
  } else if (mode === "tunnel") {
    const radius = Math.hypot(centeredX * 1.4, centeredY);
    const ring = Math.sin((radius * 5.5 - phase) * Math.PI * 2);
    const push = settings.threeDepth * (0.3 + ring * 0.35);
    x += centeredX * push * 0.45 + Math.sin(v * Math.PI * 4) * settings.threeSkew * 0.05;
    y += centeredY * push * 0.32 + Math.cos(u * Math.PI * 5) * settings.threeBend * 0.04;
    z += (1 - radius) * settings.threeDepth + ring * settings.threeDepth * 0.22;
  } else if (mode === "electric") {
    const field = Math.sin((u * 7 + v * 2 + phase) * Math.PI * 2);
    const snap = Math.floor(v * 10 + phase * 4) % 2 ? -1 : 1;
    x += snap * settings.threeSkew * (0.05 + Math.abs(centeredY) * 0.16);
    y += field * settings.threeBend * (0.08 + Math.abs(centeredX) * 0.18);
    z += field * settings.threeDepth * 0.65 + snap * settings.threeDepth * 0.18;
  } else if (mode === "plasma") {
    const radius = Math.max(0.03, Math.hypot(centeredX * 1.2, centeredY));
    const plasma = Math.sin((radius * 7 - phase * 1.5) * Math.PI * 2);
    const angle = plasma * settings.threeBend * 0.004;
    const dx = x - width / 2;
    const dy = y - height / 2;
    x = width / 2 + Math.cos(angle) * dx - Math.sin(angle) * dy + centeredX * settings.threeSkew * plasma * 0.12;
    y = height / 2 + Math.sin(angle) * dx + Math.cos(angle) * dy;
    z += plasma * settings.threeDepth * (0.35 + (1 - radius) * 0.65);
  } else if (mode === "capacitor") {
    const charge = Math.exp(-Math.abs(centeredX) * 3.5) * Math.sin((phase + u) * Math.PI * 2);
    x += centeredX * settings.threeSkew * charge * 0.28;
    y += centeredY * settings.threeBend * (0.16 + Math.abs(charge) * 0.3);
    z += Math.abs(charge) * settings.threeDepth * 1.05;
  }

  return {
    x: x - width / 2,
    y: height / 2 - y,
    z: z + (layer.depth || 0) * 18,
  };
}

function canvasAlphaSampler(image) {
  if (!image?.getContext) return null;
  try {
    const sampleCtx = image.getContext("2d", { willReadFrequently: true });
    const imageData = sampleCtx.getImageData(0, 0, image.width, image.height);
    return {
      data: imageData.data,
      width: image.width,
      height: image.height,
    };
  } catch (error) {
    return null;
  }
}

function sampleCanvasAlpha(sampler, u, v) {
  if (!sampler) return 0;
  const x = Math.min(sampler.width - 1, Math.max(0, Math.round(u * (sampler.width - 1))));
  const y = Math.min(sampler.height - 1, Math.max(0, Math.round(v * (sampler.height - 1))));
  return sampler.data[(y * sampler.width + x) * 4 + 3] / 255;
}

function buildThreeGeometry(image, settings, layer, width, height) {
  const liveMotion = state.motion.playing && !isExporting;
  const motionQuality = settings.motionQuality || "balanced";
  const qualityCut = isExporting
    ? exportQualityFactor()
    : liveMotion && motionQuality === "performance"
      ? 0.28
      : liveMotion && motionQuality === "balanced"
        ? 0.44
        : 1;
  const detailBoost = settings.threeExtrude > 0 || settings.threeRelief > 0 ? 1.25 : 1;
  const cols = Math.round((liveMotion ? 28 : 58) * detailBoost * qualityCut);
  const rows = Math.round((liveMotion ? 14 : 28) * detailBoost * qualityCut);
  const quad = baseQuad(width, height, settings, layer);
  const positions = [];
  const uvs = [];
  const indices = [];
  const sampleRelief = isExporting || !liveMotion || settings.motionQuality === "full";
  const sampler = sampleRelief && (settings.threeExtrude > 0 || settings.threeRelief > 0) ? canvasAlphaSampler(image) : null;

  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    for (let col = 0; col <= cols; col += 1) {
      const u = col / cols;
      const basePoint = mapPoint(u, v, quad, settings, layer);
      const point = threeDeformedPoint(u, v, basePoint, quad, settings, layer, width, height);
      if (sampler) {
        const alpha = sampleCanvasAlpha(sampler, u, v);
        if (alpha > 0.01) {
          const edge = Math.abs(alpha - sampleCanvasAlpha(sampler, Math.min(1, u + 1 / cols), v))
            + Math.abs(alpha - sampleCanvasAlpha(sampler, u, Math.min(1, v + 1 / rows)));
          point.z += Math.pow(alpha, 0.72) * settings.threeExtrude;
          point.z += (smoothNoise(u * 28 + v * 41 + (settings.motionPhase || 0) * 7) - 0.5) * settings.threeRelief * alpha;
          point.z += Math.min(1, edge * 2.2) * settings.threeRelief * 0.32;
        }
      }
      positions.push(point.x, point.y, point.z);
      uvs.push(u, 1 - v);
    }
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const a = row * (cols + 1) + col;
      const b = a + 1;
      const c = a + cols + 2;
      const d = a + cols + 1;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function getThreeWarpCanvas(image, settings, layer = {}) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!ensureThreeRenderer(width, height)) return null;

  if (threeGeometry) threeGeometry.dispose();
  threeGeometry = buildThreeGeometry(image, settings, layer, width, height);
  threeMesh.geometry = threeGeometry;
  let textureChanged = false;
  if (threeTextureSource !== image) {
    if (threeTexture) threeTexture.dispose();
    threeTexture = new THREE.CanvasTexture(image);
    threeTexture.minFilter = THREE.LinearFilter;
    threeTexture.magFilter = THREE.LinearFilter;
    threeTexture.flipY = false;
    threeTextureSource = image;
    textureChanged = true;
  }
  if (threeTexture && textureChanged) threeTexture.needsUpdate = true;
  threeMesh.material.map = threeTexture;
  threeMesh.material.opacity = 1;
  const deg = Math.PI / 180;
  threeMesh.rotation.set(settings.threeRotateX * deg, settings.threeRotateY * deg, settings.threeRotateZ * deg);
  const zoom = Math.max(0.08, settings.threeZoom / 100);
  threeMesh.scale.set(zoom, zoom, zoom);
  if (threeCamera) {
    threeCamera.fov = settings.threePerspective || 52;
    threeCamera.position.z = 900;
    threeCamera.lookAt(0, 0, 0);
    threeCamera.updateProjectionMatrix();
  }
  if (threeAmbientLight) threeAmbientLight.intensity = 0.5 + settings.threeLight / 220;
  if (threeKeyLight) {
    threeKeyLight.intensity = settings.threeLight / 80;
    threeKeyLight.position.set(
      -260 + settings.threeRotateY * 2.2,
      240 - settings.threeRotateX * 1.6,
      720 + settings.threeDepth * 0.45,
    );
  }
  threeMesh.material.needsUpdate = true;
  threeRenderer.clear();
  threeRenderer.render(threeScene, threeCamera);
  return threeRenderer.domElement;
}

function drawWordImage(image, settings, layer = {}) {
  if (!threeWarpEnabled(settings)) {
    drawWarpedImage(image, settings, layer);
    return;
  }

  const rendered = getThreeWarpCanvas(image, settings, layer);
  if (!rendered) {
    drawWarpedImage(image, settings, layer);
    return;
  }

  ctx.save();
  ctx.globalAlpha = layer.alpha ?? 1;
  ctx.globalCompositeOperation = layer.blend || "source-over";
  ctx.drawImage(rendered, 0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function ensureFilterCanvas(width, height) {
  if (!filterCanvas) filterCanvas = document.createElement("canvas");
  if (filterCanvas.width !== width || filterCanvas.height !== height) {
    filterCanvas.width = width;
    filterCanvas.height = height;
  }
  return filterCanvas;
}

function applyThresholdFilter(tempCtx, settings, mode) {
  const width = tempCtx.canvas.width;
  const height = tempCtx.canvas.height;
  const imageData = tempCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const amount = settings.filterAmount / 140;
  const hard = mode === "threshold";
  const cutoff = hard ? 80 + amount * 115 : 105 + amount * 75;
  const dark = hexToRgb(settings.shadowColor);
  const light = hexToRgb(settings.fillColor);
  for (let i = 0; i < data.length; i += 4) {
    const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const isInk = lum < cutoff;
    if (hard) {
      data[i] = isInk ? dark.r : light.r;
      data[i + 1] = isInk ? dark.g : light.g;
      data[i + 2] = isInk ? dark.b : light.b;
    } else {
      const grain = smoothNoise(i * 0.0004 + (settings.motionPhase || 0) * 9) > 0.42 + amount * 0.18 ? 1 : 0;
      const tone = isInk || grain ? dark : light;
      data[i] = tone.r;
      data[i + 1] = tone.g;
      data[i + 2] = tone.b;
      data[i + 3] = Math.min(255, data[i + 3] * (0.7 + amount * 0.55));
    }
  }
  tempCtx.putImageData(imageData, 0, 0);
}

function applyPostFilters(settings) {
  const mode = settings.filterMode || "none";
  const active = mode !== "none"
    || settings.filterAmount > 0
    || settings.filterBlur > 0
    || settings.filterContrast !== 100
    || settings.filterFeedback > 0;
  if (!active) return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const temp = ensureFilterCanvas(width, height);
  const tempCtx = temp.getContext("2d", { willReadFrequently: mode === "threshold" || mode === "xerox" });
  tempCtx.clearRect(0, 0, width, height);
  tempCtx.drawImage(canvas, 0, 0, width, height);

  const liveMotion = state.motion.playing && !isExporting;
  const fastPreview = (liveMotion && settings.motionQuality === "performance") || (isExporting && animationExportQuality === "draft");
  if (!fastPreview && (mode === "threshold" || mode === "xerox")) {
    applyThresholdFilter(tempCtx, settings, mode);
  }

  const amount = settings.filterAmount / 140;
  const offset = 1 + amount * 18 + settings.filterFeedback * 0.05;
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  const blurAmount = fastPreview ? Math.min(settings.filterBlur, 8) : settings.filterBlur;
  ctx.filter = `blur(${blurAmount * 0.14}px) contrast(${settings.filterContrast}%)`;
  ctx.drawImage(temp, 0, 0, width, height);

  if (mode === "bloom") {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.24 + amount * 0.56;
    ctx.filter = `blur(${3 + settings.filterBlur * 0.4 + amount * 14}px) saturate(${130 + amount * 220}%)`;
    ctx.drawImage(temp, -offset * 0.4, offset * 0.25, width + offset * 0.8, height);
  } else if (mode === "chromatic") {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.28 + amount * 0.32;
    ctx.filter = `hue-rotate(155deg) saturate(${160 + amount * 160}%)`;
    ctx.drawImage(temp, -offset, 0, width, height);
    ctx.filter = `hue-rotate(-80deg) saturate(${150 + amount * 180}%)`;
    ctx.drawImage(temp, offset, offset * 0.22, width, height);
  } else if (mode === "lcd" || mode === "crt") {
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.16 + amount * 0.34;
    const step = mode === "crt" ? 5 : 3;
    for (let y = 0; y < height; y += step) {
      ctx.fillStyle = y % (step * 2) === 0 ? "rgba(255,255,255,0.34)" : "rgba(0,0,0,0.42)";
      ctx.fillRect(0, y, width, 1);
    }
    if (mode === "crt") {
      const gradient = ctx.createRadialGradient(width / 2, height / 2, height * 0.08, width / 2, height / 2, height * 0.82);
      gradient.addColorStop(0, "rgba(255,255,255,0)");
      gradient.addColorStop(1, "rgba(0,0,0,0.42)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (mode === "thermal") {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.2 + amount * 0.48;
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "rgba(53, 247, 255, 0.55)");
    gradient.addColorStop(0.38, "rgba(215, 255, 49, 0.45)");
    gradient.addColorStop(0.72, "rgba(255, 49, 191, 0.48)");
    gradient.addColorStop(1, "rgba(255, 118, 28, 0.38)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  } else if (mode === "invert") {
    ctx.globalCompositeOperation = "difference";
    ctx.globalAlpha = 0.2 + amount * 0.7;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
  }

  if (settings.filterFeedback > 0 && !fastPreview) {
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = Math.min(0.5, settings.filterFeedback / 210);
    ctx.filter = `blur(${Math.max(0.4, settings.filterBlur * 0.08)}px)`;
    for (let i = 1; i <= 3; i += 1) {
      ctx.drawImage(temp, offset * i * 0.45, -offset * i * 0.25, width, height);
    }
  }
  ctx.restore();
}

function clearPhotoLayerCache() {
  photoLayerCache = { key: "", canvas: null };
}

function updatePhotoStatus() {
  if (!controls.photoStatus) return;
  if (!photoImage) {
    controls.photoStatus.textContent = "файл не выбран";
    return;
  }
  const name = state.photo?.name || "photo";
  controls.photoStatus.textContent = `${name} · ${photoImage.naturalWidth || photoImage.width}×${photoImage.naturalHeight || photoImage.height}`;
}

function photoLayerKey(settings, width, height) {
  const keys = [
    state.photo?.version || 0,
    width,
    height,
    settings.photoFit,
    settings.photoBlend,
    settings.photoPalette,
    settings.photoMaskShape,
    settings.photoKeyMode,
    settings.photoWarpMode,
    ...photoRangeIds.map((id) => settings[id]),
    settings.textureMode,
    settings.textureAmount,
    settings.patternScale,
    settings.strokeColor,
    settings.fillColor,
    settings.shadowColor,
    settings.backgroundColor,
    settings.meshColor,
  ];
  return keys.join("|");
}

function photoDrawRect(settings, width, height) {
  const iw = photoImage?.naturalWidth || photoImage?.width || 1;
  const ih = photoImage?.naturalHeight || photoImage?.height || 1;
  const scale = Math.max(0.02, settings.photoScale / 100);
  if (settings.photoFit === "stretch") {
    return {
      x: width * 0.5 + settings.photoX,
      y: height * 0.5 + settings.photoY,
      w: width * scale,
      h: height * scale,
    };
  }
  const base = settings.photoFit === "contain"
    ? Math.min(width / iw, height / ih)
    : Math.max(width / iw, height / ih);
  return {
    x: width * 0.5 + settings.photoX,
    y: height * 0.5 + settings.photoY,
    w: iw * base * scale,
    h: ih * base * scale,
  };
}

function applyPhotoPixelate(layerCtx, amount) {
  const pixel = Math.max(1, Math.round(amount));
  if (pixel <= 1) return;
  const { width, height } = layerCtx.canvas;
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(width / pixel));
  small.height = Math.max(1, Math.round(height / pixel));
  const smallCtx = small.getContext("2d");
  smallCtx.imageSmoothingEnabled = false;
  smallCtx.drawImage(layerCtx.canvas, 0, 0, small.width, small.height);
  layerCtx.clearRect(0, 0, width, height);
  layerCtx.imageSmoothingEnabled = false;
  layerCtx.drawImage(small, 0, 0, width, height);
  layerCtx.imageSmoothingEnabled = true;
}

function applyPhotoGlitch(layerCtx, settings) {
  const amount = settings.photoGlitch / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  source.getContext("2d").drawImage(layerCtx.canvas, 0, 0);
  const strips = Math.round(7 + amount * 36);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-over";
  for (let i = 0; i < strips; i += 1) {
    const seed = i * 19 + state.photo.version;
    const y = Math.round(smoothNoise(seed) * height);
    const h = Math.max(2, Math.round(2 + smoothNoise(seed + 4) * (8 + amount * 34)));
    const dx = Math.round((smoothNoise(seed + 8) - 0.5) * width * 0.18 * amount);
    layerCtx.globalAlpha = 0.55 + amount * 0.35;
    layerCtx.drawImage(source, 0, y, width, h, dx, y, width, h);
    if (amount > 0.42 && i % 3 === 0) {
      layerCtx.globalCompositeOperation = "screen";
      layerCtx.globalAlpha = amount * 0.24;
      layerCtx.fillStyle = i % 2 ? settings.meshColor : settings.strokeColor;
      layerCtx.fillRect(Math.max(0, dx), y, width * (0.12 + smoothNoise(seed + 11) * 0.42), Math.max(1, h * 0.45));
      layerCtx.globalCompositeOperation = "source-over";
    }
  }
  layerCtx.restore();
}

function applyPhotoWarp(layerCtx, settings) {
  const amount = settings.photoWarp / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  source.getContext("2d").drawImage(layerCtx.canvas, 0, 0);
  layerCtx.clearRect(0, 0, width, height);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-over";
  layerCtx.imageSmoothingEnabled = false;
  const mode = settings.photoWarpMode || "wave";
  const slice = mode === "shred" ? 4 : Math.max(2, Math.round(14 - amount * 9));
  for (let y = 0; y < height; y += slice) {
    const yn = y / Math.max(1, height);
    const charge = Math.exp(-Math.abs(yn - 0.52) * 5.4);
    const seed = Math.floor(y / slice) * 31 + state.photo.version;
    let dx = 0;
    let dy = 0;
    if (mode === "charge") {
      dx = Math.sin(yn * Math.PI * 8.5 + smoothNoise(seed) * 4) * width * 0.052 * amount * charge;
      dy = (smoothNoise(seed + 9) - 0.5) * height * 0.018 * amount * charge;
    } else if (mode === "ripple") {
      dx = Math.sin(yn * Math.PI * 13 + amount * 2.4) * width * 0.032 * amount;
      dy = Math.cos(yn * Math.PI * 9) * height * 0.01 * amount;
    } else if (mode === "shred") {
      dx = (smoothNoise(seed) - 0.5) * width * 0.18 * amount;
      dy = (smoothNoise(seed + 3) - 0.5) * height * 0.018 * amount;
    } else {
      dx = Math.sin(yn * Math.PI * 5.2 + smoothNoise(seed) * 2) * width * 0.045 * amount;
    }
    layerCtx.drawImage(source, 0, y, width, Math.min(slice + 1, height - y), dx, y + dy, width, Math.min(slice + 1, height - y));
  }
  layerCtx.imageSmoothingEnabled = true;
  layerCtx.restore();
}

function applyPhotoChannelShift(layerCtx, settings) {
  const amount = Math.round(settings.photoChannelShift || 0);
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const imageData = layerCtx.getImageData(0, 0, width, height);
  const source = new Uint8ClampedArray(imageData.data);
  const data = imageData.data;
  const shift = Math.max(1, Math.round(amount * 0.42));
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    const drift = Math.round(Math.sin(y * 0.032 + state.photo.version) * shift * 0.34);
    for (let x = 0; x < width; x += 1) {
      const i = (row + x) * 4;
      const rx = Math.min(width - 1, Math.max(0, x + shift + drift));
      const bx = Math.min(width - 1, Math.max(0, x - shift + drift));
      data[i] = source[(row + rx) * 4];
      data[i + 2] = source[(row + bx) * 4 + 2];
    }
  }
  layerCtx.putImageData(imageData, 0, 0);
}

function paletteColorStops(settings, lum) {
  const fill = hexToRgb(settings.fillColor || "#ffffff");
  const stroke = hexToRgb(settings.strokeColor || "#ffffff");
  const shadow = hexToRgb(settings.shadowColor || "#000000");
  const bg = hexToRgb(settings.backgroundColor || "#000000");
  const mesh = hexToRgb(settings.meshColor || settings.strokeColor || "#ffffff");
  const t = clamp01(lum / 255);
  const mixRgb = (a, b, m) => ({
    r: lerpValue(a.r, b.r, m),
    g: lerpValue(a.g, b.g, m),
    b: lerpValue(a.b, b.b, m),
  });
  if (settings.photoPalette === "blueprint") return mixRgb({ r: 8, g: 34, b: 98 }, { r: 235, g: 245, b: 255 }, t);
  if (settings.photoPalette === "thermal") {
    if (t < 0.5) return mixRgb({ r: 30, g: 12, b: 70 }, { r: 255, g: 42, b: 168 }, t * 2);
    return mixRgb({ r: 255, g: 42, b: 168 }, { r: 218, g: 255, b: 49 }, (t - 0.5) * 2);
  }
  if (settings.photoPalette === "acid") {
    if (t < 0.5) return mixRgb({ r: 5, g: 5, b: 5 }, { r: 54, g: 247, b: 255 }, t * 2);
    return mixRgb({ r: 54, g: 247, b: 255 }, { r: 215, g: 255, b: 49 }, (t - 0.5) * 2);
  }
  if (settings.photoPalette === "mono") return mixRgb(bg, stroke, t);
  return mixRgb(shadow, settings.photoPalette === "duotone" ? mesh : fill, t);
}

function applyPhotoTone(layerCtx, settings) {
  const thresholdAmount = settings.photoThreshold / 100;
  const ditherAmount = settings.photoDither / 100;
  const posterAmount = settings.photoPosterize / 100;
  const duotoneAmount = Math.max(settings.photoDuotone / 100, settings.photoPalette === "natural" ? 0 : 0.82);
  const solarizeAmount = settings.photoSolarize / 100;
  const keyCutAmount = settings.photoKeyCut / 100;
  const hasKey = keyCutAmount > 0 && settings.photoKeyMode !== "off";
  if (thresholdAmount <= 0 && ditherAmount <= 0 && posterAmount <= 0 && duotoneAmount <= 0 && solarizeAmount <= 0 && !hasKey) return;
  const { width, height } = layerCtx.canvas;
  const imageData = layerCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const light = hexToRgb(settings.strokeColor || settings.fillColor || "#ffffff");
  const dark = hexToRgb(settings.backgroundColor || settings.shadowColor || "#000000");
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const levels = Math.max(2, Math.round(18 - posterAmount * 14));
  const cutoff = 92 + thresholdAmount * 86;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      if (data[i + 3] <= 0) continue;
      const baseLum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (hasKey) {
        let keyed = 0;
        if (settings.photoKeyMode === "white") keyed = clamp01((baseLum - (210 - keyCutAmount * 115)) / 64);
        if (settings.photoKeyMode === "black") keyed = clamp01(((72 + keyCutAmount * 105) - baseLum) / 64);
        if (settings.photoKeyMode === "green") {
          const greenPull = data[i + 1] - Math.max(data[i], data[i + 2]);
          keyed = clamp01((greenPull - (18 + (1 - keyCutAmount) * 80)) / 90);
        }
        data[i + 3] = Math.round(data[i + 3] * (1 - keyed * keyCutAmount));
        if (data[i + 3] <= 2) continue;
      }
      const dither = (bayer[(x % 4) + (y % 4) * 4] - 7.5) * ditherAmount * 8;
      if (solarizeAmount > 0) {
        const solarGate = baseLum > 118 ? solarizeAmount : solarizeAmount * 0.34;
        data[i] = lerpValue(data[i], 255 - data[i], solarGate);
        data[i + 1] = lerpValue(data[i + 1], 255 - data[i + 1], solarGate);
        data[i + 2] = lerpValue(data[i + 2], 255 - data[i + 2], solarGate);
      }
      if (posterAmount > 0) {
        data[i] = Math.round(data[i] / 255 * (levels - 1)) / (levels - 1) * 255;
        data[i + 1] = Math.round(data[i + 1] / 255 * (levels - 1)) / (levels - 1) * 255;
        data[i + 2] = Math.round(data[i + 2] / 255 * (levels - 1)) / (levels - 1) * 255;
      }
      if (duotoneAmount > 0) {
        const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 + dither;
        const target = paletteColorStops(settings, lum);
        data[i] = lerpValue(data[i], target.r, duotoneAmount);
        data[i + 1] = lerpValue(data[i + 1], target.g, duotoneAmount);
        data[i + 2] = lerpValue(data[i + 2], target.b, duotoneAmount);
      }
      if (thresholdAmount > 0 || ditherAmount > 0.35) {
        const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 + dither;
        const ink = lum < cutoff;
        const target = ink ? dark : light;
        const mix = Math.max(thresholdAmount, ditherAmount * 0.55);
        data[i] = lerpValue(data[i], target.r, mix);
        data[i + 1] = lerpValue(data[i + 1], target.g, mix);
        data[i + 2] = lerpValue(data[i + 2], target.b, mix);
      }
    }
  }
  layerCtx.putImageData(imageData, 0, 0);
}

function applyPhotoSharpEdge(layerCtx, settings) {
  const sharpen = settings.photoSharpen / 100;
  const edge = settings.photoEdge / 100;
  if (sharpen <= 0 && edge <= 0) return;
  const { width, height } = layerCtx.canvas;
  if (width < 3 || height < 3) return;
  const imageData = layerCtx.getImageData(0, 0, width, height);
  const source = new Uint8ClampedArray(imageData.data);
  const data = imageData.data;
  const edgeColor = hexToRgb(settings.strokeColor || "#ffffff");
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = (y * width + x) * 4;
      if (source[i + 3] <= 0) continue;
      for (let c = 0; c < 3; c += 1) {
        const center = source[i + c];
        const laplace = center * 4
          - source[((y - 1) * width + x) * 4 + c]
          - source[((y + 1) * width + x) * 4 + c]
          - source[(y * width + x - 1) * 4 + c]
          - source[(y * width + x + 1) * 4 + c];
        data[i + c] = Math.max(0, Math.min(255, center + laplace * sharpen * 0.72));
      }
      if (edge > 0) {
        const lum = Math.abs(
          (source[i] + source[i + 1] + source[i + 2]) * 0.33 * 4
          - (source[((y - 1) * width + x) * 4] + source[((y + 1) * width + x) * 4] + source[(y * width + x - 1) * 4] + source[(y * width + x + 1) * 4]) * 0.33
        );
        const e = clamp01((lum - 10) / 120) * edge;
        data[i] = lerpValue(data[i], edgeColor.r, e);
        data[i + 1] = lerpValue(data[i + 1], edgeColor.g, e);
        data[i + 2] = lerpValue(data[i + 2], edgeColor.b, e);
      }
    }
  }
  layerCtx.putImageData(imageData, 0, 0);
}

function applyPhotoGrain(layerCtx, settings) {
  const amount = settings.photoGrain / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const imageData = layerCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const strength = 58 * amount;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 0) continue;
    const seed = (i * 0.00037 + state.photo.version * 13.17) % 97;
    const n = (smoothNoise(seed) - 0.5) * strength;
    data[i] = Math.max(0, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + n));
  }
  layerCtx.putImageData(imageData, 0, 0);
}

function drawPhotoVignette(layerCtx, settings) {
  const amount = settings.photoVignette / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const radius = Math.hypot(width, height) * 0.58;
  const gradient = layerCtx.createRadialGradient(width * 0.5, height * 0.5, radius * (0.18 + amount * 0.26), width * 0.5, height * 0.5, radius);
  gradient.addColorStop(0, "rgba(0,0,0,0)");
  gradient.addColorStop(1, `rgba(0,0,0,${0.25 + amount * 0.58})`);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-atop";
  layerCtx.fillStyle = gradient;
  layerCtx.fillRect(0, 0, width, height);
  layerCtx.restore();
}

function roundedPath(context, x, y, w, h, radius) {
  const r = Math.min(Math.abs(w) / 2, Math.abs(h) / 2, Math.max(0, radius));
  context.moveTo(x + r, y);
  context.lineTo(x + w - r, y);
  context.quadraticCurveTo(x + w, y, x + w, y + r);
  context.lineTo(x + w, y + h - r);
  context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  context.lineTo(x + r, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
}

function applyPhotoMask(layerCtx, settings, rect) {
  const shape = settings.photoMaskShape || "none";
  const roundAmount = settings.photoMaskRound / 100;
  const featherAmount = settings.photoMaskFeather / 100;
  if (shape === "none" && roundAmount <= 0 && featherAmount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const maskCtx = mask.getContext("2d");
  maskCtx.save();
  maskCtx.translate(rect.x, rect.y);
  maskCtx.rotate((settings.photoRotate * Math.PI) / 180);
  maskCtx.transform(1, Math.tan((settings.photoSkewY * Math.PI) / 360), Math.tan((settings.photoSkewX * Math.PI) / 360), 1, 0, 0);
  maskCtx.fillStyle = "#fff";
  maskCtx.beginPath();
  const x = -rect.w / 2;
  const y = -rect.h / 2;
  const r = Math.min(rect.w, rect.h) * Math.max(roundAmount, shape === "rounded" ? 0.14 : 0);
  if (shape === "circle") {
    maskCtx.ellipse(0, 0, rect.w / 2, rect.h / 2, 0, 0, Math.PI * 2);
  } else if (shape === "diagonal") {
    maskCtx.moveTo(x + rect.w * 0.08, y);
    maskCtx.lineTo(x + rect.w, y);
    maskCtx.lineTo(x + rect.w * 0.92, y + rect.h);
    maskCtx.lineTo(x, y + rect.h);
    maskCtx.closePath();
  } else {
    roundedPath(maskCtx, x, y, rect.w, rect.h, r);
    if (shape === "ticket") {
      const bite = Math.min(rect.w, rect.h) * 0.065;
      for (let i = 1; i < 6; i += 1) {
        const by = y + (rect.h / 6) * i;
        maskCtx.moveTo(x, by);
        maskCtx.arc(x, by, bite, -Math.PI / 2, Math.PI / 2);
        maskCtx.moveTo(x + rect.w, by);
        maskCtx.arc(x + rect.w, by, bite, Math.PI / 2, -Math.PI / 2);
      }
    }
  }
  maskCtx.fill("evenodd");
  maskCtx.restore();
  if (featherAmount > 0) {
    const feathered = document.createElement("canvas");
    feathered.width = width;
    feathered.height = height;
    const featherCtx = feathered.getContext("2d");
    featherCtx.filter = `blur(${Math.max(1, featherAmount * 28)}px)`;
    featherCtx.drawImage(mask, 0, 0);
    maskCtx.clearRect(0, 0, width, height);
    maskCtx.drawImage(feathered, 0, 0);
  }
  layerCtx.save();
  layerCtx.globalCompositeOperation = "destination-in";
  layerCtx.drawImage(mask, 0, 0);
  layerCtx.restore();
}

function drawPhotoScanlines(layerCtx, settings) {
  const amount = settings.photoScanlines / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const step = Math.max(2, Math.round(7 - amount * 4));
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-atop";
  for (let y = 0; y < height; y += step) {
    layerCtx.globalAlpha = 0.12 + amount * 0.32;
    layerCtx.fillStyle = y % (step * 2) === 0 ? rgba(settings.strokeColor, 0.62) : "rgba(0,0,0,0.55)";
    layerCtx.fillRect(0, y, width, Math.max(1, Math.round(step * 0.24)));
  }
  layerCtx.restore();
}

function drawPhotoHalftone(layerCtx, settings) {
  const amount = settings.photoHalftone / 100;
  if (amount <= 0) return;
  const { width, height } = layerCtx.canvas;
  const step = Math.max(6, Math.round(24 - amount * 15));
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-atop";
  layerCtx.fillStyle = rgba(settings.strokeColor || "#ffffff", 0.25 + amount * 0.5);
  for (let y = step * 0.5; y < height; y += step) {
    for (let x = step * 0.5; x < width; x += step) {
      const wave = 0.35 + smoothNoise(x * 0.018 + y * 0.026) * 0.65;
      layerCtx.beginPath();
      layerCtx.arc(x, y, step * (0.08 + wave * amount * 0.34), 0, Math.PI * 2);
      layerCtx.fill();
    }
  }
  layerCtx.restore();
}

function getPhotoLayerCanvas(settings) {
  if (!settings.photoMode || !photoImage) return null;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const key = photoLayerKey(settings, width, height);
  if (photoLayerCache.key === key && photoLayerCache.canvas) return photoLayerCache.canvas;

  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = height;
  const layerCtx = layer.getContext("2d", { willReadFrequently: true });
  const rect = photoDrawRect(settings, width, height);
  layerCtx.save();
  layerCtx.translate(rect.x, rect.y);
  layerCtx.rotate((settings.photoRotate * Math.PI) / 180);
  layerCtx.transform(1, Math.tan((settings.photoSkewY * Math.PI) / 360), Math.tan((settings.photoSkewX * Math.PI) / 360), 1, 0, 0);
  layerCtx.filter = `brightness(${settings.photoBrightness}%) contrast(${settings.photoContrast}%) saturate(${settings.photoSaturate}%) hue-rotate(${settings.photoHue}deg) invert(${settings.photoInvert}%) blur(${Math.max(0, settings.photoBlur * 0.18)}px)`;
  layerCtx.drawImage(photoImage, -rect.w / 2, -rect.h / 2, rect.w, rect.h);
  layerCtx.restore();
  layerCtx.filter = "none";

  applyPhotoPixelate(layerCtx, settings.photoPixelate);
  applyPhotoWarp(layerCtx, settings);
  applyPhotoGlitch(layerCtx, settings);
  applyPhotoTone(layerCtx, settings);
  applyPhotoChannelShift(layerCtx, settings);
  applyPhotoSharpEdge(layerCtx, settings);
  drawPhotoScanlines(layerCtx, settings);
  drawPhotoHalftone(layerCtx, settings);
  applyPhotoGrain(layerCtx, settings);
  drawPhotoVignette(layerCtx, settings);
  applyTexture(layerCtx, settings, width, height);
  applyPhotoMask(layerCtx, settings, rect);

  photoLayerCache = { key, canvas: layer };
  return layer;
}

function layerOpacity(settings, name) {
  const value = settings[`layer${name}Opacity`];
  return clamp01((Number.isFinite(value) ? value : 100) / 100);
}

function layerVisible(settings, name) {
  return settings[`layer${name}Visible`] !== false && layerOpacity(settings, name) > 0.005;
}

function withLayerAlpha(settings, name, draw) {
  if (!layerVisible(settings, name)) return;
  ctx.save();
  ctx.globalAlpha *= layerOpacity(settings, name);
  draw(layerOpacity(settings, name));
  ctx.restore();
}

function resizeScratchCanvas(target, width, height) {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (target.width !== w || target.height !== h) {
    target.width = w;
    target.height = h;
  }
  return target.getContext("2d", { willReadFrequently: true });
}

function cameraVideoRect(settings, width, height) {
  const placement = settings.cameraVideoPlacement || "center";
  const aspect = (cameraVideo.videoWidth || 16) / Math.max(1, cameraVideo.videoHeight || 9);
  if (placement === "full") return { x: 0, y: 0, w: width, h: height, mask: "none" };
  if (placement === "corner") {
    const w = width * (0.3 + cameraMotion.hands * 0.08);
    const h = w / aspect;
    return {
      x: width - w - width * (0.035 + Math.max(0, 0.5 - cameraMotion.x) * 0.04),
      y: height * (0.055 + cameraMotion.velocity * 0.045),
      w,
      h,
      mask: "rect",
    };
  }
  if (placement === "halo") {
    const size = Math.min(width, height) * (0.7 + cameraMotion.size * 0.16 + cameraMotion.head * 0.28);
    return {
      x: width * (0.5 + (cameraMotion.headX - 0.5) * 0.2) - size / 2,
      y: height * (0.48 + (cameraMotion.headY - 0.28) * 0.28) - size / 2,
      w: size,
      h: size,
      mask: "circle",
    };
  }
  const handX = cameraMotion.rightHand > cameraMotion.leftHand ? cameraMotion.rightHandX : cameraMotion.leftHandX;
  const handY = cameraMotion.rightHand > cameraMotion.leftHand ? cameraMotion.rightHandY : cameraMotion.leftHandY;
  const w = width * (0.58 + cameraMotion.spreadX * 0.14 + cameraMotion.hands * 0.08);
  const h = Math.min(height * 0.74, w / aspect);
  return {
    x: width * (0.5 + (lerpValue(cameraMotion.x, handX, cameraMotion.hands) - 0.5) * 0.18) - w / 2,
    y: height * (0.5 + (lerpValue(cameraMotion.y, handY, cameraMotion.hands) - 0.5) * 0.16) - h / 2,
    w,
    h,
    mask: "rect",
  };
}

function applyCameraVideoStyle(layerCtx, settings) {
  const style = settings.cameraVideoStyle || "mono";
  const edgeAmount = Math.max(0, Number(settings.cameraVideoEdge || 0) / 100);
  const threshold = 34 + (Number(settings.cameraVideoThreshold || 44) / 100) * 172;
  if (style === "raw" && edgeAmount <= 0.01) return;
  const width = layerCtx.canvas.width;
  const height = layerCtx.canvas.height;
  const image = layerCtx.getImageData(0, 0, width, height);
  const data = image.data;
  const lumas = style === "edge" || edgeAmount > 0.01 ? new Uint8ClampedArray(width * height) : null;
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    if (lumas) lumas[p] = luma;
  }
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const ink = hexToRgb(settings.fillColor || "#ffffff");
  const accent = hexToRgb(settings.strokeColor || "#65f0a1");
  for (let y = 0, p = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, p += 1) {
      const i = p * 4;
      const luma = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      const right = x < width - 1 && lumas ? lumas[p + 1] : luma;
      const down = y < height - 1 && lumas ? lumas[p + width] : luma;
      const edge = lumas ? Math.min(255, (Math.abs(luma - right) + Math.abs(luma - down)) * (0.9 + edgeAmount * 2.4)) : 0;
      if (style === "edge") {
        const a = edge > threshold * 0.52 ? Math.min(255, edge * 1.7) : 0;
        data[i] = ink.r;
        data[i + 1] = ink.g;
        data[i + 2] = ink.b;
        data[i + 3] = a;
      } else if (style === "dither") {
        const gate = threshold + (bayer[(x % 4) + (y % 4) * 4] - 7.5) * 9 - edge * edgeAmount * 0.28;
        const on = luma > gate || edge > threshold * 0.78;
        data[i] = on ? ink.r : accent.r;
        data[i + 1] = on ? ink.g : accent.g;
        data[i + 2] = on ? ink.b : accent.b;
        data[i + 3] = on ? 235 : Math.round(edge * 0.35 * edgeAmount);
      } else if (style === "thermal") {
        const heat = clamp01((luma - 28) / 210 + edge / 430 + cameraMotion.energy * 0.22);
        data[i] = Math.round(lerpValue(28, 255, heat));
        data[i + 1] = Math.round(lerpValue(70, 42 + accent.g * 0.45, heat));
        data[i + 2] = Math.round(lerpValue(190, 168 + ink.b * 0.2, 1 - Math.abs(heat - 0.5) * 1.2));
        data[i + 3] = Math.round(65 + heat * 175);
      } else if (style === "mono") {
        const on = luma + edge * edgeAmount * 0.65 > threshold;
        data[i] = ink.r;
        data[i + 1] = ink.g;
        data[i + 2] = ink.b;
        data[i + 3] = on ? 230 : Math.round(edge * 0.32 * edgeAmount);
      } else if (edgeAmount > 0.01) {
        data[i + 3] = Math.max(data[i + 3] * 0.38, edge * edgeAmount);
      }
    }
  }
  layerCtx.putImageData(image, 0, 0);
}

function applyCameraHandVideoDistortion(layerCtx, settings) {
  const energyFallback = clamp01(cameraMotion.energy * 1.15 + cameraMotion.raw * 0.8);
  const sideBias = cameraMotion.x < 0.5 ? -1 : 1;
  const sideAmount = clamp01(Math.abs(cameraMotion.x - 0.5) * 1.8 + cameraMotion.velocity * 0.55);
  const fallbackLeft = sideBias < 0 ? energyFallback * (0.42 + sideAmount) : energyFallback * 0.12;
  const fallbackRight = sideBias > 0 ? energyFallback * (0.42 + sideAmount) : energyFallback * 0.12;
  const left = clamp01(Math.max(cameraMotion.leftHand * 2.25, fallbackLeft));
  const right = clamp01(Math.max(cameraMotion.rightHand * 2.25, fallbackRight));
  const hands = Math.max(left, right, cameraMotion.hands, energyFallback * 0.48);
  const speed = clamp01(cameraMotion.velocity * 1.8 + hands * 0.36 + energyFallback * 0.22);
  const breakup = clamp01((Number(settings.cameraHandBreak || 0) / 100) * (hands * 1.1 + speed * 0.52 + energyFallback * 0.18));
  const stretch = clamp01((Number(settings.cameraHandStretch || 0) / 100) * (left + right + speed * 0.75 + energyFallback * 0.28) * 0.76);
  const tear = clamp01((Number(settings.cameraPixelTear || 0) / 100) * (hands * 0.95 + Math.abs(right - left) * 0.55 + speed * 0.48 + energyFallback * 0.22));
  if (breakup <= 0.006 && stretch <= 0.006 && tear <= 0.006) return;

  const width = layerCtx.canvas.width;
  const height = layerCtx.canvas.height;
  const tempCtx = resizeScratchCanvas(cameraWarpCanvas, width, height);
  tempCtx.clearRect(0, 0, width, height);
  tempCtx.drawImage(layerCtx.canvas, 0, 0);
  layerCtx.clearRect(0, 0, width, height);

  const mode = settings.cameraHandMode || "breakup";
  const balance = right - left;
  const leftY = cameraMotion.leftHandY || 0.6;
  const rightY = cameraMotion.rightHandY || 0.6;
  const activeY = right > left ? rightY : leftY;
  const rows = Math.max(12, Math.round(18 + breakup * 40 + tear * 36));
  const time = performance.now() * 0.001;
  layerCtx.save();
  layerCtx.imageSmoothingEnabled = false;

  for (let i = 0; i < rows; i += 1) {
    const y0 = Math.floor((i / rows) * height);
    const y1 = Math.floor(((i + 1) / rows) * height);
    const rowH = Math.max(1, y1 - y0);
    const yNorm = y0 / Math.max(1, height);
    const leftInfluence = left * Math.exp(-Math.abs(yNorm - leftY) * 4.2);
    const rightInfluence = right * Math.exp(-Math.abs(yNorm - rightY) * 4.2);
    const localHands = Math.max(leftInfluence, rightInfluence);
    const localBalance = rightInfluence - leftInfluence;
    const n = smoothNoise(i * 13.7 + Math.floor(time * (6 + speed * 20)));
    const wave = Math.sin((yNorm * 7 + time * (1.2 + speed * 2.4) + n) * Math.PI * 2);
    let offset = (localBalance * width * 0.18 + balance * width * 0.045 + wave * width * 0.035 * stretch) * (0.35 + breakup);
    let scaleX = 1 + Math.abs(localBalance) * 0.24 * stretch + (n - 0.5) * 0.08 * breakup;
    let alpha = 1;
    let srcY = y0;
    let srcH = rowH;

    if (mode === "stretch") {
      offset += (localBalance || balance) * width * 0.1 * stretch;
      scaleX += localHands * 0.42 * stretch;
    } else if (mode === "datamosh") {
      srcY = Math.max(0, Math.min(height - rowH, y0 + Math.round((n - 0.5 + localBalance) * height * 0.11 * breakup)));
      offset += (n - 0.5) * width * 0.22 * tear;
      alpha = 0.82 + n * 0.18;
    } else if (mode === "scanrip") {
      offset += (i % 2 ? -1 : 1) * width * (0.018 + localHands * 0.11) * (breakup + tear);
      srcH = Math.max(1, Math.round(rowH * (0.55 + n * 0.9)));
      alpha = 0.7 + localHands * 0.3;
    } else if (mode === "sparkcut") {
      const gate = n + localHands * 0.9 + speed * 0.45;
      if (gate > 1.18) {
        srcY = Math.max(0, Math.min(height - 1, Math.round(srcY)));
        srcH = Math.max(1, Math.min(height - srcY, Math.round(srcH)));
        layerCtx.globalCompositeOperation = "lighter";
        layerCtx.globalAlpha = Math.min(0.95, 0.28 + gate * 0.34);
        layerCtx.drawImage(tempCtx.canvas, 0, srcY, width, srcH, offset, y0, width * scaleX, rowH);
        layerCtx.globalCompositeOperation = "source-over";
        continue;
      }
      alpha = 0.78 + localHands * 0.16;
    } else {
      offset += (n - 0.5) * width * 0.16 * tear;
      if (localHands > 0.18 && n > 0.64) alpha = 0.42 + n * 0.36;
    }

    srcY = Math.max(0, Math.min(height - 1, Math.round(srcY)));
    srcH = Math.max(1, Math.min(height - srcY, Math.round(srcH)));
    layerCtx.globalAlpha = alpha;
    layerCtx.drawImage(tempCtx.canvas, 0, srcY, width, srcH, offset, y0, width * scaleX, rowH);
    if (tear > 0.08 && localHands > 0.05) {
      const blockW = Math.max(3, Math.round(width * (0.018 + tear * 0.08) * (0.5 + n)));
      const blockX = Math.round((rightInfluence > leftInfluence ? cameraMotion.rightHandX : cameraMotion.leftHandX) * width + (n - 0.5) * width * 0.18);
      layerCtx.globalAlpha = Math.min(0.55, tear * localHands * 0.7);
      layerCtx.drawImage(tempCtx.canvas, Math.max(0, blockX - blockW), srcY, blockW, srcH, blockX + offset * 0.45, y0, blockW * (1 + stretch), rowH);
    }
  }

  if (breakup > 0.04 || tear > 0.04) {
    const dots = Math.round((breakup + tear + speed) * 24);
    layerCtx.fillStyle = rgba(settings.fillColor || "#ffffff", 0.42);
    for (let i = 0; i < dots; i += 1) {
      const side = i % 2 ? cameraMotion.leftHandX : cameraMotion.rightHandX;
      const handY = i % 2 ? cameraMotion.leftHandY : cameraMotion.rightHandY;
      const n = smoothNoise(i * 19.1 + Math.floor(time * 18));
      const x = (side + (n - 0.5) * 0.36) * width;
      const y = (handY + (smoothNoise(i * 9.4) - 0.5) * 0.28) * height;
      const size = 1 + Math.round((breakup + tear) * 5 * (0.4 + n));
      layerCtx.globalAlpha = 0.2 + n * 0.5;
      layerCtx.fillRect(x, y, size * (mode === "scanrip" ? 3 : 1), size);
    }
  }

  layerCtx.restore();
  layerCtx.globalAlpha = 1;
  layerCtx.globalCompositeOperation = "source-over";
}

function getCameraVideoLayerCanvas(settings) {
  if (!settings.cameraStage || !cameraStream || cameraVideo.readyState < 2) return null;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = settings.motionQuality === "performance" ? 0.42 : 0.56;
  const layerCtx = resizeScratchCanvas(cameraLayerCanvas, width * scale, height * scale);
  const lowW = cameraLayerCanvas.width;
  const lowH = cameraLayerCanvas.height;
  const rect = cameraVideoRect(settings, lowW, lowH);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-over";
  layerCtx.clearRect(0, 0, lowW, lowH);
  if (cameraTrailCanvas.width === lowW && cameraTrailCanvas.height === lowH && settings.cameraTrail > 0) {
    layerCtx.globalAlpha = clamp01(Number(settings.cameraTrail || 0) / 100) * 0.62;
    layerCtx.drawImage(cameraTrailCanvas, 0, 0);
    layerCtx.globalAlpha = 1;
  }
  layerCtx.save();
  if (rect.mask === "circle") {
    layerCtx.beginPath();
    layerCtx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(rect.w, rect.h) / 2, 0, Math.PI * 2);
    layerCtx.clip();
  } else if (rect.mask === "rect") {
    roundedPath(layerCtx, rect.x, rect.y, rect.w, rect.h, Math.max(2, Math.min(rect.w, rect.h) * 0.035));
    layerCtx.clip();
  }
  layerCtx.filter = "grayscale(1) contrast(1.28) brightness(0.86)";
  layerCtx.translate(rect.x + rect.w, rect.y);
  layerCtx.scale(-1, 1);
  layerCtx.drawImage(cameraVideo, 0, 0, rect.w, rect.h);
  layerCtx.restore();
  layerCtx.filter = "none";
  applyCameraHandVideoDistortion(layerCtx, settings);
  applyCameraVideoStyle(layerCtx, settings);
  layerCtx.save();
  layerCtx.globalCompositeOperation = "source-atop";
  layerCtx.strokeStyle = rgba(settings.strokeColor || "#ffffff", 0.28 + cameraMotion.energy * 0.35);
  layerCtx.lineWidth = Math.max(1, lowW * 0.0015);
  const scanStep = Math.max(3, Math.round(9 - cameraMotion.energy * 4));
  for (let y = 0; y < lowH; y += scanStep) {
    layerCtx.globalAlpha = 0.14;
    layerCtx.beginPath();
    layerCtx.moveTo(0, y);
    layerCtx.lineTo(lowW, y);
    layerCtx.stroke();
  }
  layerCtx.restore();
  layerCtx.restore();
  const trailCtx = resizeScratchCanvas(cameraTrailCanvas, lowW, lowH);
  trailCtx.clearRect(0, 0, lowW, lowH);
  trailCtx.drawImage(cameraLayerCanvas, 0, 0);
  return cameraLayerCanvas;
}

function drawCameraVideoLayer(settings) {
  const layer = getCameraVideoLayerCanvas(settings);
  if (!layer) return;
  const opacity = clamp01(Number(settings.cameraVideoOpacity || 0) / 100);
  if (opacity <= 0) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = settings.cameraVideoStyle === "raw" ? "source-over" : "screen";
  ctx.drawImage(layer, 0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.restore();
}

function drawPhotoLayer(settings) {
  if (!layerVisible(settings, "Photo")) return;
  const layer = getPhotoLayerCanvas(settings);
  if (!layer) return;
  ctx.save();
  ctx.globalAlpha = clamp01(settings.photoOpacity / 100) * layerOpacity(settings, "Photo");
  ctx.globalCompositeOperation = settings.photoBlend || "source-over";
  ctx.drawImage(layer, 0, 0, canvas.clientWidth, canvas.clientHeight);
  ctx.restore();
}

function drawBackground(settings) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  if (settings.lettersOnly || !layerVisible(settings, "Background")) return;

  if (!settings.transparent || !isExporting) {
    ctx.save();
    ctx.globalAlpha = layerOpacity(settings, "Background");
    ctx.fillStyle = settings.backgroundColor;
    ctx.fillRect(0, 0, width, height);

    if (settings.stageGrid !== false) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = "rgba(255,255,255,0.32)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (settings.stageShards !== false) drawShards(settings);
    drawLayoutFrame(settings);
    ctx.restore();
  }
}

function drawSlantedRect(x, y, w, h, tilt, fill, stroke = null, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x + tilt, y);
  ctx.lineTo(x + w + tilt, y);
  ctx.lineTo(x + w - tilt, y + h);
  ctx.lineTo(x - tilt, y + h);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawLayoutFrame(settings) {
  const mode = settings.layoutMode;
  if (mode === "free") return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const inset = settings.layoutInset;
  const splitY = height * (settings.layoutSplit / 100);
  const tilt = settings.layoutTilt * 2.2;
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;

  if (mode === "poster") {
    const bands = [
      [0.05, 0.23, settings.meshColor, settings.fillColor],
      [0.29, 0.46, "#efede4", settings.shadowColor],
      [0.52, 0.69, "#ff2aa8", "#10110f"],
      [0.75, 0.92, settings.fillColor, settings.strokeColor],
    ];
    ctx.save();
    bands.forEach(([a, b, fill, stroke], index) => {
      const y = height * a;
      const h = height * (b - a);
      drawSlantedRect(left, y, right - left, h, (index % 2 ? -1 : 1) * tilt, fill, stroke, 0.94);
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = stroke;
      for (let i = 0; i < 10; i += 1) {
        ctx.fillRect(left + smoothNoise(index * 30 + i) * (right - left), y + smoothNoise(i * 8) * h, width * 0.04, 1);
      }
      ctx.globalAlpha = 1;
    });
    ctx.restore();
    return;
  }

  if (mode === "pcb") {
    ctx.save();
    ctx.shadowColor = rgba(settings.fillColor, 0.65);
    ctx.shadowBlur = 20;
    ctx.fillStyle = rgba(settings.backgroundColor, 0.2);
    ctx.strokeStyle = rgba(settings.fillColor, 0.8);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(left, top + 20, right - left, bottom - top - 40, 18);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = rgba(settings.fillColor, 0.45);
    [[left + 18, top + 42], [right - 18, top + 42], [left + 18, bottom - 42], [right - 18, bottom - 42]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.clearRect(x - 3, y - 3, 6, 6);
    });
    ctx.strokeStyle = rgba(settings.strokeColor, 0.42);
    ctx.lineWidth = 1;
    for (let y = top + 50; y < bottom - 40; y += 22) {
      drawBrokenLine(ctx, left + 42, y, right - 42, y + (smoothNoise(y) - 0.5) * 12, 10, 4);
    }
    ctx.restore();
    return;
  }

  if (mode === "vhs") {
    ctx.save();
    drawSlantedRect(left, top, right - left, bottom - top, tilt * 0.45, "#111214", rgba(settings.strokeColor, 0.32), 1);
    ctx.fillStyle = rgba(settings.strokeColor, 0.18);
    ctx.fillRect(left + 24, top + 28, right - left - 48, 42);
    ctx.fillStyle = rgba(settings.meshColor, 0.92);
    ctx.fillRect(left + 24, top + 28, (right - left - 48) * 0.34, 42);
    ctx.fillStyle = rgba(settings.fillColor, 0.8);
    ctx.fillRect(left + 24, bottom - 86, right - left - 48, 28);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.42);
    ctx.lineWidth = 1;
    for (let y = top + 100; y < bottom - 105; y += 22) drawBrokenLine(ctx, left + 30, y, right - 30, y + (smoothNoise(y) - 0.5) * 8, 16, 3);
    ctx.font = "18px Courier New, monospace";
    ctx.fillStyle = rgba(settings.strokeColor, 0.78);
    ctx.fillText("VHS // TRACKING // SP", left + 34, bottom - 52);
    ctx.restore();
    return;
  }

  if (mode === "cassette") {
    ctx.save();
    ctx.fillStyle = rgba(settings.strokeColor, 0.86);
    ctx.strokeStyle = rgba(settings.backgroundColor, 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left + 24, top + 82, right - left - 48, bottom - top - 164, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(settings.backgroundColor, 0.72);
    ctx.fillRect(left + 64, top + 122, right - left - 128, 58);
    ctx.fillStyle = rgba(settings.meshColor, 0.9);
    [[left + 150, splitY], [right - 150, splitY]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(settings.backgroundColor, 0.75);
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(settings.meshColor, 0.9);
    });
    ctx.strokeStyle = rgba(settings.backgroundColor, 0.45);
    ctx.strokeRect(left + 76, bottom - 148, right - left - 152, 54);
    ctx.restore();
    return;
  }

  if (mode === "floppy") {
    ctx.save();
    ctx.fillStyle = "#171918";
    ctx.strokeStyle = rgba(settings.strokeColor, 0.42);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left + 76, top + 30, right - left - 152, bottom - top - 60, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(settings.strokeColor, 0.74);
    ctx.fillRect(left + 150, top + 54, right - left - 300, height * 0.18);
    ctx.fillStyle = rgba(settings.backgroundColor, 0.82);
    ctx.fillRect(right - 220, top + 54, 76, height * 0.18);
    ctx.fillStyle = rgba(settings.fillColor, 0.9);
    ctx.fillRect(left + 124, bottom - 190, right - left - 248, 120);
    ctx.strokeStyle = rgba(settings.backgroundColor, 0.5);
    for (let y = bottom - 166; y < bottom - 88; y += 18) ctx.strokeRect(left + 146, y, right - left - 292, 1);
    ctx.restore();
    return;
  }

  if (mode === "receipt") {
    ctx.save();
    ctx.fillStyle = "rgba(242, 239, 224, 0.94)";
    ctx.strokeStyle = "rgba(16,16,16,0.36)";
    const receiptLeft = left + width * 0.14;
    const receiptW = right - left - width * 0.28;
    ctx.fillRect(receiptLeft, top + 20, receiptW, bottom - top - 40);
    ctx.strokeRect(receiptLeft, top + 20, receiptW, bottom - top - 40);
    ctx.fillStyle = "rgba(16,16,16,0.22)";
    for (let y = top + 52; y < bottom - 50; y += 16) {
      ctx.fillRect(receiptLeft + 26, y, receiptW * (0.25 + smoothNoise(y) * 0.58), 2);
    }
    ctx.font = "13px Courier New, monospace";
    ctx.fillStyle = "rgba(16,16,16,0.62)";
    ctx.fillText("TOTAL SIGNAL / PRINT ERR", receiptLeft + 28, bottom - 72);
    ctx.restore();
    return;
  }

  if (mode === "terminal") {
    ctx.save();
    ctx.fillStyle = "#050705";
    ctx.fillRect(left, top, right - left, bottom - top);
    ctx.strokeStyle = rgba(settings.fillColor, 0.5);
    ctx.strokeRect(left, top, right - left, bottom - top);
    ctx.fillStyle = rgba(settings.fillColor, 0.18);
    ctx.fillRect(left, top, right - left, 30);
    ctx.font = "13px Courier New, monospace";
    ctx.fillStyle = rgba(settings.fillColor, 0.86);
    ctx.fillText("BOOT://ELECTRO_TEXT_RENDERER/RETRO_TERMINAL", left + 14, top + 9);
    ctx.strokeStyle = rgba(settings.fillColor, 0.12);
    for (let y = top + 54; y < bottom; y += 18) ctx.beginPath(), ctx.moveTo(left, y), ctx.lineTo(right, y), ctx.stroke();
    for (let x = left + 18; x < right; x += 36) ctx.beginPath(), ctx.moveTo(x, top + 30), ctx.lineTo(x, bottom), ctx.stroke();
    ctx.restore();
    return;
  }

  if (mode === "arcade") {
    ctx.save();
    ctx.fillStyle = "#08080a";
    ctx.fillRect(left, top, right - left, bottom - top);
    const block = Math.max(12, settings.patternScale * 0.8);
    [settings.fillColor, settings.meshColor, settings.strokeColor, settings.shadowColor].forEach((color, index) => {
      ctx.fillStyle = color;
      for (let x = left + index * block; x < right; x += block * 4) {
        ctx.fillRect(x, top, block * 2, block);
        ctx.fillRect(x + block, bottom - block, block * 2, block);
      }
    });
    ctx.strokeStyle = rgba(settings.strokeColor, 0.7);
    ctx.lineWidth = 4;
    ctx.strokeRect(left + 16, top + 16, right - left - 32, bottom - top - 32);
    ctx.restore();
    return;
  }

  if (mode === "minidisc") {
    ctx.save();
    ctx.fillStyle = rgba(settings.strokeColor, 0.22);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.52);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left + 70, top + 36, right - left - 140, bottom - top - 72, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(settings.meshColor, 0.7);
    ctx.fillRect(left + 104, top + 64, right - left - 208, 48);
    const cx = width * 0.5;
    const cy = height * 0.54;
    const gradient = ctx.createRadialGradient(cx, cy, 16, cx, cy, height * 0.3);
    gradient.addColorStop(0, rgba(settings.backgroundColor, 0.9));
    gradient.addColorStop(0.55, rgba(settings.fillColor, 0.5));
    gradient.addColorStop(1, rgba(settings.strokeColor, 0.12));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, height * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (mode === "teletext") {
    ctx.save();
    ctx.fillStyle = "#101010";
    ctx.fillRect(left, top, right - left, bottom - top);
    const colors = ["#ff2aa8", "#65f0a1", "#42d2ff", "#f5bf48", "#efede4"];
    colors.forEach((color, index) => {
      ctx.fillStyle = color;
      ctx.fillRect(left + index * ((right - left) / colors.length), top, (right - left) / colors.length, 24);
    });
    ctx.fillStyle = rgba(settings.strokeColor, 0.22);
    const step = 18;
    for (let y = top + 58; y < bottom - 38; y += step) {
      for (let x = left + 24; x < right - 24; x += step) {
        if (smoothNoise(x * 0.1 + y * 0.2) > 0.62) ctx.fillRect(x, y, step * 0.8, step * 0.8);
      }
    }
    ctx.restore();
    return;
  }

  if (mode === "xerox") {
    ctx.save();
    ctx.fillStyle = "rgba(232, 231, 220, 0.88)";
    ctx.fillRect(left + 46, top + 24, right - left - 92, bottom - top - 48);
    ctx.strokeStyle = "rgba(15,15,15,0.5)";
    ctx.strokeRect(left + 46, top + 24, right - left - 92, bottom - top - 48);
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 90; i += 1) {
      ctx.fillStyle = i % 2 ? "#000" : "#fff";
      ctx.fillRect(left + smoothNoise(i) * (right - left), top + smoothNoise(i * 3.1) * (bottom - top), 1 + smoothNoise(i * 5) * 5, 1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    return;
  }

  if (mode === "rave") {
    ctx.save();
    const bandH = (bottom - top) / 5;
    [settings.fillColor, settings.meshColor, "#ff2aa8", "#65f0a1", settings.strokeColor].forEach((color, index) => {
      drawSlantedRect(left, top + index * bandH, right - left, bandH - 8, (index % 2 ? -1 : 1) * tilt, color, "#101010", 0.94);
    });
    ctx.strokeStyle = rgba("#101010", 0.48);
    for (let i = 0; i < 42; i += 1) {
      const x = left + smoothNoise(i * 2) * (right - left);
      drawBrokenLine(ctx, x, top + 20, x + (smoothNoise(i) - 0.5) * 120, bottom - 20, 7, 12);
    }
    ctx.restore();
    return;
  }

  if (mode === "security") {
    ctx.save();
    drawSlantedRect(left, top + height * 0.05, right - left, bottom - top - height * 0.1, tilt, "rgba(8, 8, 8, 0.94)", rgba(settings.strokeColor, 0.48), 1);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.28);
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i += 1) {
      const x = left + width * (0.1 + i * 0.085);
      const y = top + height * (0.18 + smoothNoise(i) * 0.2);
      ctx.strokeRect(x, y, width * (0.08 + smoothNoise(i * 2) * 0.12), height * (0.12 + smoothNoise(i * 3) * 0.18));
    }
    ctx.fillStyle = rgba(settings.strokeColor, 0.78);
    ctx.font = "12px Courier New, monospace";
    splitMicroText(settings.microText).slice(0, 6).forEach((line, index) => {
      ctx.fillText(`0${index + 1}) ${line}`.slice(0, 38), left + 18, bottom - 120 + index * 16);
    });
    ctx.font = "28px Arial, sans-serif";
    ctx.fillText(editionLabel(settings), right - 210, bottom - 46);
    ctx.restore();
    return;
  }

  if (mode === "tag" || mode === "split" || mode === "pack") {
    const tagBottom = mode === "tag" ? bottom : splitY;
    drawSlantedRect(left, top, right - left, tagBottom - top, tilt, "rgba(9, 9, 9, 0.9)", rgba(settings.strokeColor, 0.34), 1);
    ctx.save();
    ctx.fillStyle = rgba(settings.strokeColor, 0.6);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.42);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(width * 0.5, top + 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeRect(left + 18, top + 22, width * 0.28, 18);
    ctx.strokeRect(right - width * 0.32, top + 20, width * 0.2, 22);
    ctx.restore();
  }

  if (mode === "browser" || mode === "split" || mode === "pack") {
    const stripTop = mode === "browser" ? height * 0.58 : splitY + inset * 0.4;
    const stripH = Math.max(72, bottom - stripTop);
    drawSlantedRect(left, stripTop, right - left, stripH, -tilt * 0.55, rgba(settings.fillColor, 0.2), rgba(settings.strokeColor, 0.5), 1);
    ctx.save();
    ctx.fillStyle = rgba(settings.shadowColor, 0.92);
    ctx.fillRect(left + 2, stripTop + 2, right - left - 4, 20);
    ctx.fillStyle = rgba(settings.meshColor, 0.76);
    ctx.fillRect(left + 2, stripTop + 22, right - left - 4, 16);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.72);
    ctx.lineWidth = 1;
    for (let x = left + 10; x < right - 10; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, stripTop + 2);
      ctx.lineTo(x, stripTop + stripH - 4);
      ctx.stroke();
    }
    for (let y = stripTop + 44; y < stripTop + stripH - 6; y += 18) {
      ctx.beginPath();
      ctx.moveTo(left + 4, y);
      ctx.lineTo(right - 4, y);
      ctx.stroke();
    }
    ctx.fillStyle = rgba(settings.strokeColor, 0.85);
    ctx.font = "11px Courier New, monospace";
    ctx.fillText(`Post   Digital   Net.art   ${editionLabel(settings)}    □  ○  ×`, left + 8, stripTop + 5);
    ctx.fillText("verification_code / browser_window / simulated captcha", left + 8, stripTop + stripH - 20);
    ctx.restore();
  }

  if (mode === "pack" && settings.plasticShine > 0) {
    ctx.save();
    ctx.globalAlpha = settings.plasticShine / 160;
    const gradient = ctx.createLinearGradient(left, splitY, right, bottom);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.34, "rgba(255,255,255,0.75)");
    gradient.addColorStop(0.5, "rgba(255,255,255,0.08)");
    gradient.addColorStop(1, "rgba(255,255,255,0.3)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(left - tilt, splitY - 6);
    ctx.lineTo(right + tilt, splitY + 20);
    ctx.lineTo(right - 24, bottom);
    ctx.lineTo(left + 12, bottom - 28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShards(settings) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const centerY = height * 0.46;
  const shards = [
    [0.05, 0.22, 0.27, 0.06, 0.17, 0.39],
    [0.0, 0.54, 0.31, 0.18, 0.39, 0.65],
    [0.68, 0.18, 1.02, 0.34, 0.77, 0.43],
    [0.35, 0.09, 0.62, 0.19, 0.46, 0.32],
    [0.12, 0.73, 0.35, 0.59, 0.28, 0.83],
    [0.57, 0.72, 0.91, 0.58, 0.73, 0.87],
  ];
  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = settings.shadowColor;
  shards.forEach((shape, index) => {
    ctx.beginPath();
    ctx.moveTo(shape[0] * width, shape[1] * height + Math.sin(index) * 12);
    ctx.lineTo(shape[2] * width, shape[3] * height + centerY * 0.05);
    ctx.lineTo(shape[4] * width, shape[5] * height);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();
}

function drawMesh(settings, layer = {}) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const quad = baseQuad(width, height, settings, layer);
  const cols = 12;
  const rows = 6;
  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = settings.meshColor;
  ctx.lineWidth = 1.2;

  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    ctx.beginPath();
    for (let col = 0; col <= cols; col += 1) {
      const p = mapPoint(col / cols, v, quad, settings, { ...layer, jitter: 0.2 });
      if (col === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  for (let col = 0; col <= cols; col += 1) {
    const u = col / cols;
    ctx.beginPath();
    for (let row = 0; row <= rows; row += 1) {
      const p = mapPoint(u, row / rows, quad, settings, { ...layer, jitter: 0.2 });
      if (row === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = settings.meshColor;
  for (let i = 0; i < 18; i += 1) {
    const u = smoothNoise(i * 2.7);
    const v = smoothNoise(i * 5.1);
    const p = mapPoint(u, v, quad, settings, { ...layer, jitter: 0.2 });
    const r = i % 4 === 0 ? 2.8 : 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function cellCornerPath(col, row, quad, settings) {
  const u0 = col / CELL_COLS;
  const u1 = (col + 1) / CELL_COLS;
  const v0 = row / CELL_ROWS;
  const v1 = (row + 1) / CELL_ROWS;
  return [
    mapPoint(u0, v0, quad, settings, { jitter: 0.1 }),
    mapPoint(u1, v0, quad, settings, { jitter: 0.1 }),
    mapPoint(u1, v1, quad, settings, { jitter: 0.1 }),
    mapPoint(u0, v1, quad, settings, { jitter: 0.1 }),
  ];
}

function cellCenterPoint(col, row, settings) {
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  return mapPoint((col + 0.5) / CELL_COLS, (row + 0.5) / CELL_ROWS, quad, settings, { jitter: 0.1 });
}

function drawCellEditor(settings) {
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  ctx.save();
  ctx.lineWidth = 1;

  for (let row = 0; row < CELL_ROWS; row += 1) {
    for (let col = 0; col < CELL_COLS; col += 1) {
      const points = cellCornerPath(col, row, quad, settings);
      const selected = col === state.selectedCell.col && row === state.selectedCell.row;
      const edited = Boolean(renderCellEdits(settings)[cellKey(col, row)]);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      points.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      ctx.closePath();
      if (selected) {
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = settings.meshColor;
        ctx.fill();
      }
      ctx.globalAlpha = selected ? 0.95 : 0.45;
      ctx.strokeStyle = selected ? "#65f0a1" : settings.meshColor;
      ctx.stroke();

      const center = cellCenterPoint(col, row, settings);
      ctx.globalAlpha = 1;
      ctx.fillStyle = selected ? "#65f0a1" : edited ? settings.meshColor : "rgba(239,237,228,0.75)";
      ctx.strokeStyle = "#10110f";
      ctx.lineWidth = selected ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.arc(center.x, center.y, selected ? 6 : edited ? 4.8 : 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBrushPinOverlay(settings) {
  if (!settings.showBrush && !settings.showPins) return;
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  ctx.save();

  if (settings.showBrush) {
    const strokes = renderBrushStrokes(settings).slice(-90);
    strokes.forEach((stroke, index) => {
      const center = bilerp(quad, stroke.u, stroke.v);
      const radius = Math.max(5, stroke.size * 0.5);
      ctx.globalAlpha = 0.08 + (index / Math.max(1, strokes.length)) * 0.28;
      ctx.strokeStyle = stroke.mode === "erase" ? "#ff4d4d" : settings.meshColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      if (Math.hypot(stroke.dx, stroke.dy) > 1) {
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(center.x + stroke.dx * 0.7, center.y + stroke.dy * 0.7);
        ctx.stroke();
      }
    });
  }

  if (settings.showPins) {
    renderPins(settings).forEach((pin, index) => {
      const center = bilerp(quad, pin.u, pin.v);
      const radius = Math.max(6, pin.radius * 0.58);
      ctx.globalAlpha = 0.2 + pin.strength / 160;
      ctx.fillStyle = rgba(settings.strokeColor, 0.28);
      ctx.strokeStyle = index % 2 ? settings.meshColor : settings.strokeColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center.x - radius * 0.45, center.y);
      ctx.lineTo(center.x + radius * 0.45, center.y);
      ctx.moveTo(center.x, center.y - radius * 0.45);
      ctx.lineTo(center.x, center.y + radius * 0.45);
      ctx.stroke();
    });
  }

  ctx.restore();
}

function electricStagePoints(settings) {
  const points = letterBounds
    .map((bounds, index) => (bounds ? letterStagePoint(index, settings) : null))
    .filter(Boolean);
  if (points.length >= 2) return points;
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  return [bilerp(quad, 0.22, 0.42), bilerp(quad, 0.78, 0.52)];
}

function drawJaggedArc(targetCtx, from, to, segments, jitter, seed) {
  targetCtx.beginPath();
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = lerpValue(from.x, to.x, t);
    const y = lerpValue(from.y, to.y, t);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / length;
    const ny = dx / length;
    const kink = (smoothNoise(seed + i * 7.1) - 0.5) * jitter * (i === 0 || i === segments ? 0 : 1);
    if (i === 0) targetCtx.moveTo(x, y);
    else targetCtx.lineTo(x + nx * kink, y + ny * kink);
  }
  targetCtx.stroke();
}

function drawElectricStar(targetCtx, x, y, radius, seed) {
  targetCtx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    const r = radius * (0.35 + smoothNoise(seed + i * 3.7) * 0.8);
    targetCtx.moveTo(x, y);
    targetCtx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  targetCtx.stroke();
}

function drawElectricGlow(settings) {
  if (settings.lettersOnly || !electricModeMatches(settings, "neon", "current", "pcb") || settings.electricNeon <= 0) return;
  const glowLayer = getTintedCanvas(settings.meshColor, 1);
  const coreLayer = getTintedCanvas(settings.strokeColor, 1);
  ctx.save();
  ctx.filter = `blur(${Math.max(2, settings.electricNeon * 0.09)}px)`;
  drawWordImage(glowLayer, settings, {
    alpha: Math.min(0.68, settings.electricNeon / 150),
    blend: "screen",
    jitter: 0.35,
    trail: 0.03,
  });
  ctx.filter = `blur(${Math.max(1, settings.electricNeon * 0.035)}px)`;
  drawWordImage(coreLayer, settings, {
    alpha: Math.min(0.42, settings.electricNeon / 220),
    blend: "lighter",
    jitter: 0.2,
  });
  ctx.restore();
}

function drawCircuitTraces(settings, points) {
  const density = settings.electricTraces / 100;
  if (density <= 0 && !electricModeMatches(settings, "circuit", "pcb")) return;
  ctx.save();
  ctx.globalAlpha = 0.34 + density * 0.36;
  ctx.strokeStyle = rgba(settings.meshColor, 0.76);
  ctx.fillStyle = rgba(settings.strokeColor, 0.72);
  ctx.lineWidth = Math.max(1, 1 + density * 2.2);
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    if (!next || index > points.length - 2) return;
    const midX = lerpValue(point.x, next.x, 0.5) + (smoothNoise(index * 9) - 0.5) * 70 * density;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(midX, point.y);
    ctx.lineTo(midX, next.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    [point, next].forEach((pad, padIndex) => {
      const r = 3 + density * 5 + (padIndex ? 1 : 0);
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  });
  ctx.restore();
}

function drawOscilloscope(settings) {
  if (!electricModeMatches(settings, "scope", "current", "hum")) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const voltage = Math.max(0.2, settings.electricVoltage / 100);
  const y = height * (0.78 - Math.min(0.28, settings.electricCurrent / 500));
  const phase = (settings.motionPhase || 0) * Math.PI * 2;
  ctx.save();
  ctx.globalAlpha = 0.38 + voltage * 0.32;
  ctx.strokeStyle = rgba(settings.meshColor, 0.86);
  ctx.lineWidth = 1.2 + voltage * 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 180; i += 1) {
    const t = i / 180;
    const x = width * (0.08 + t * 0.84);
    const wave = Math.sin(t * settings.electricFrequency * Math.PI * 2 + phase);
    const mod = Math.sin(t * Math.PI * 14 + phase * 0.6) * 0.32;
    const yy = y + (wave + mod) * settings.electricCurrent * 0.18 * voltage;
    if (i === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  ctx.globalAlpha *= 0.45;
  ctx.strokeStyle = rgba(settings.strokeColor, 0.52);
  drawBrokenLine(ctx, width * 0.08, y, width * 0.92, y, 26, 1);
  ctx.restore();
}

function drawMagneticField(settings, points) {
  if (!electricModeMatches(settings, "magnetic")) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const center = points[Math.floor(points.length / 2)] || { x: width / 2, y: height / 2 };
  const amount = Math.max(0.12, settings.electricVoltage / 120);
  ctx.save();
  ctx.globalAlpha = 0.16 + amount * 0.22;
  ctx.strokeStyle = rgba(settings.meshColor, 0.7);
  ctx.lineWidth = 1;
  for (let i = 0; i < 9; i += 1) {
    ctx.beginPath();
    ctx.ellipse(
      center.x,
      center.y,
      width * (0.12 + i * 0.045) * amount,
      height * (0.05 + i * 0.03) * amount,
      (i % 2 ? -1 : 1) * 0.22,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawStaticCharge(settings, points) {
  if (!electricModeMatches(settings, "static", "short") && settings.electricStatic <= 0) return;
  const count = Math.min(180, Math.round(18 + settings.electricStatic * 1.15));
  const phase = settings.motionPhase || 0;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < count; i += 1) {
    const base = points[i % points.length];
    const angle = smoothNoise(i * 4.7 + phase * 20) * Math.PI * 2;
    const dist = 14 + smoothNoise(i * 6.1) * (settings.electricStatic * 0.72 + settings.electricVoltage * 0.25);
    const r = 1.1 + smoothNoise(i * 8.3) * 2.8;
    ctx.globalAlpha = 0.22 + smoothNoise(i * 9.4) * 0.56;
    ctx.fillStyle = i % 3 ? settings.meshColor : settings.strokeColor;
    ctx.beginPath();
    ctx.arc(base.x + Math.cos(angle) * dist, base.y + Math.sin(angle) * dist, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawVoltageArcs(settings, points) {
  if (!electricModeMatches(settings, "arcs", "short") && settings.electricArcs <= 0) return;
  const arcCount = Math.max(electricModeMatches(settings, "arcs", "short") ? 2 : 0, Math.round(settings.electricArcs));
  const voltage = Math.max(0.1, settings.electricVoltage / 100);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.lineCap = "round";
  for (let i = 0; i < arcCount; i += 1) {
    const a = points[i % points.length];
    const b = points[(i + 1 + Math.floor(smoothNoise(i * 7) * Math.max(1, points.length - 1))) % points.length];
    if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 12) continue;
    ctx.globalAlpha = 0.32 + voltage * 0.5;
    ctx.strokeStyle = i % 2 ? rgba(settings.meshColor, 0.86) : rgba(settings.strokeColor, 0.9);
    ctx.lineWidth = 0.8 + voltage * 2.1;
    drawJaggedArc(ctx, a, b, 7 + Math.floor(voltage * 6), 12 + settings.electricVoltage * 0.18, i * 11 + (settings.motionPhase || 0) * 30);
    ctx.globalAlpha *= 0.35;
    ctx.lineWidth += 5;
    drawJaggedArc(ctx, a, b, 5, 8 + settings.electricVoltage * 0.12, i * 17);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawShortCircuit(settings, points) {
  if (!electricModeMatches(settings, "short") && settings.electricOverload < 20) return;
  const amount = Math.max(settings.electricOverload, settings.electricVoltage) / 120;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  points.forEach((point, index) => {
    if (index % 2 && settings.electricMode !== "short") return;
    ctx.globalAlpha = 0.22 + amount * 0.46;
    ctx.strokeStyle = index % 2 ? settings.meshColor : settings.strokeColor;
    ctx.lineWidth = 1 + amount * 2;
    drawElectricStar(ctx, point.x, point.y, 10 + amount * 32, index * 13 + (settings.motionPhase || 0) * 10);
    ctx.globalAlpha = 0.12 + amount * 0.18;
    ctx.fillStyle = "#050505";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 4 + amount * 10, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawCurrentFlow(settings, points) {
  if (!electricModeMatches(settings, "current", "neon", "pcb")) return;
  const phase = settings.motionPhase || 0;
  const amount = Math.max(0.18, settings.electricCurrent / 100);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < Math.max(2, points.length - 1); i += 1) {
    const a = points[i % points.length];
    const b = points[(i + 1) % points.length];
    const t = (phase * (0.9 + amount) + i / Math.max(2, points.length)) % 1;
    const x = lerpValue(a.x, b.x, t);
    const y = lerpValue(a.y, b.y, t);
    ctx.globalAlpha = 0.38 + amount * 0.42;
    ctx.fillStyle = i % 2 ? settings.meshColor : settings.strokeColor;
    ctx.shadowBlur = 14 + amount * 18;
    ctx.shadowColor = settings.meshColor;
    ctx.beginPath();
    ctx.arc(x, y, 3 + amount * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawOverloadBands(settings) {
  if (!electricModeMatches(settings, "overload") && settings.electricOverload <= 0) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const amount = settings.electricOverload / 120;
  const bands = Math.round(4 + amount * 18);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < bands; i += 1) {
    const y = height * smoothNoise(i * 5.4 + Math.floor((settings.motionTime || 0) * 10));
    const h = 1 + smoothNoise(i * 9.2) * 5;
    const x = (smoothNoise(i * 11.6) - 0.5) * amount * 90;
    ctx.globalAlpha = 0.06 + amount * 0.18;
    ctx.fillStyle = i % 2 ? settings.meshColor : settings.strokeColor;
    ctx.fillRect(x, y, width * (0.35 + smoothNoise(i * 3) * 0.78), h);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawPolarityMarks(settings, points) {
  if (!electricModeMatches(settings, "polarity", "pcb")) return;
  const labels = ["+12V", "GND", "VCC", "0V", "AC", "DC", "LIVE", "LOAD"];
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.font = `${Math.max(10, settings.fontSize * 0.09)}px "Courier New", monospace`;
  ctx.textBaseline = "middle";
  points.forEach((point, index) => {
    const label = labels[index % labels.length];
    const x = point.x + (index % 2 ? 16 : -42);
    const y = point.y + (index % 3 - 1) * 18;
    ctx.fillStyle = index % 2 ? rgba(settings.meshColor, 0.82) : rgba(settings.strokeColor, 0.82);
    ctx.fillText(label, x, y);
    ctx.strokeStyle = rgba(settings.strokeColor, 0.45);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(x, y);
    ctx.stroke();
  });
  ctx.restore();
}

function drawElectricBrushSparks(settings) {
  const sparks = renderBrushStrokes(settings).filter((stroke) => stroke.mode === "spark" || stroke.mode === "charge" || stroke.mode === "burn").slice(-80);
  if (!sparks.length) return;
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  sparks.forEach((stroke, index) => {
    const point = bilerp(quad, stroke.u, stroke.v);
    ctx.globalAlpha = 0.12 + (index / Math.max(1, sparks.length)) * 0.36;
    ctx.strokeStyle = stroke.mode === "burn" ? rgba(settings.strokeColor, 0.82) : rgba(settings.meshColor, 0.86);
    ctx.lineWidth = stroke.mode === "charge" ? 1.8 : 1.1;
    drawElectricStar(ctx, point.x, point.y, Math.max(8, stroke.size * 0.9), index * 23);
  });
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function graphicColor(settings) {
  return settings.graphicColor || settings.strokeColor || "#f2f2ec";
}

function graphicAlpha(settings, multiplier = 1) {
  const layerAlpha = Math.max(0, settings.graphicAlphaMultiplier ?? 1);
  return Math.min(0.96, Math.max(0.08, (0.22 + settings.graphicDensity / 170) * multiplier)) * layerAlpha;
}

function setGraphicDash(targetCtx, settings, seed = 0) {
  const dash = Math.max(0, settings.graphicDash || 0);
  if (dash < 4) {
    targetCtx.setLineDash([]);
    return;
  }
  const long = Math.max(5, dash * (0.16 + smoothNoise(seed * 3.7) * 0.12));
  const gap = Math.max(3, dash * (0.08 + smoothNoise(seed * 5.2) * 0.1));
  const dot = Math.max(1, settings.graphicLineWeight * 0.65);
  targetCtx.setLineDash(seed % 3 === 0 ? [long, gap, dot, gap * 1.2] : [long, gap]);
}

function drawGraphicPacket(targetCtx, x, y, size, settings, seed = 0) {
  const color = graphicColor(settings);
  targetCtx.save();
  targetCtx.translate(x, y);
  targetCtx.rotate((smoothNoise(seed * 2.9) - 0.5) * 0.5);
  targetCtx.fillStyle = seed % 2 ? settings.meshColor : color;
  targetCtx.globalAlpha *= 0.78;
  if (seed % 3 === 0) {
    targetCtx.fillRect(-size * 0.55, -size * 0.34, size * 1.1, size * 0.68);
  } else {
    targetCtx.beginPath();
    targetCtx.arc(0, 0, size * 0.46, 0, Math.PI * 2);
    targetCtx.fill();
  }
  targetCtx.restore();
}

function drawGraphicPolyline(points, settings, seed = 0) {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  ctx.strokeStyle = rgba(graphicColor(settings), graphicAlpha(settings, 0.95));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight);
  setGraphicDash(ctx, settings, seed);
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const point = points[i];
    drawSteppedTrace(
      ctx,
      prev.x,
      prev.y,
      point.x,
      point.y,
      Math.max(2, Math.round(settings.graphicStep * 0.45 + (i % 4))),
      settings.graphicJitter * 0.22,
      seed + i * 13 + (settings.motionPhase || 0) * 19,
    );
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGraphicSignalRiver(settings, width, height, amount) {
  const color = graphicColor(settings);
  const phase = settings.motionPhase || 0;
  const rows = Math.round(4 + amount * 12);
  const spread = height * (0.08 + settings.graphicSpread / 420);
  const center = height * (0.5 + settings.graphicDrift / 520);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  for (let row = 0; row < rows; row += 1) {
    const t = rows <= 1 ? 0.5 : row / (rows - 1);
    const y = center + (t - 0.5) * spread * 2 + (smoothNoise(row * 4.7 + Math.floor(phase * 16)) - 0.5) * settings.graphicJitter * 0.5;
    const left = width * (0.08 + smoothNoise(row * 2.1) * 0.1);
    const right = width * (0.9 - smoothNoise(row * 3.3) * 0.08);
    ctx.globalAlpha = graphicAlpha(settings, 0.42 + t * 0.38);
    ctx.strokeStyle = row % 3 === 0 ? settings.meshColor : color;
    ctx.lineWidth = Math.max(1, settings.graphicLineWeight * (0.65 + smoothNoise(row * 6.1) * 0.65));
    setGraphicDash(ctx, settings, row);
    drawSteppedTrace(ctx, left, y, right, y + (smoothNoise(row * 8.2) - 0.5) * settings.graphicSpread * 0.35, Math.max(5, settings.graphicStep), settings.graphicJitter * 0.48, row * 17 + phase * 9);
    const packets = Math.round(1 + amount * 4);
    for (let p = 0; p < packets; p += 1) {
      const travel = (phase * (0.35 + amount * 0.7) + p / packets + smoothNoise(row * 11 + p * 3)) % 1;
      const x = lerpValue(left, right, travel);
      drawGraphicPacket(ctx, x, y, settings.graphicNodeSize * (0.8 + amount), settings, row * 20 + p);
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGraphicPcbLanes(settings, width, height, amount) {
  const color = graphicColor(settings);
  const phase = Math.floor((settings.motionPhase || 0) * 18);
  const count = Math.round(5 + amount * 16);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = rgba(color, graphicAlpha(settings, 0.72));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight);
  ctx.lineCap = "square";
  for (let i = 0; i < count; i += 1) {
    const y = height * (0.16 + smoothNoise(i * 3.1) * 0.68);
    const start = width * (0.05 + smoothNoise(i * 5.8) * 0.18);
    const end = width * (0.76 + smoothNoise(i * 6.9) * 0.2);
    const mid = lerpValue(start, end, 0.35 + smoothNoise(i * 9.7) * 0.3);
    const bend = (smoothNoise(i * 4.2 + phase) - 0.5) * settings.graphicSpread * 0.55;
    ctx.globalAlpha = graphicAlpha(settings, 0.35 + smoothNoise(i * 2.3) * 0.5);
    setGraphicDash(ctx, settings, i);
    ctx.beginPath();
    ctx.moveTo(start, y);
    ctx.lineTo(mid, y);
    ctx.lineTo(mid, y + bend);
    ctx.lineTo(end, y + bend);
    ctx.stroke();
    drawGraphicPacket(ctx, mid, y + bend, settings.graphicNodeSize * (1 + amount * 0.8), settings, i);
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGraphicStarField(settings, width, height, amount) {
  const phase = Math.floor((settings.motionPhase || 0) * 14);
  const count = Math.round(3 + amount * 11);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = rgba(graphicColor(settings), graphicAlpha(settings, 0.9));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight * 0.7);
  for (let i = 0; i < count; i += 1) {
    if (smoothNoise(i * 6.3 + phase) < 0.18) continue;
    const x = width * (0.08 + smoothNoise(i * 4.7) * 0.84);
    const y = height * (0.12 + smoothNoise(i * 8.1) * 0.74);
    const radius = settings.graphicLength * (0.15 + amount * 0.34 + smoothNoise(i * 2.2) * 0.2);
    ctx.globalAlpha = graphicAlpha(settings, 0.38 + smoothNoise(i * 3.4) * 0.62);
    drawElectricStar(ctx, x, y, radius, i * 43 + phase);
    for (let p = 0; p < 3 + Math.round(amount * 4); p += 1) {
      drawGraphicPacket(
        ctx,
        x + (smoothNoise(i * 19 + p * 4) - 0.5) * radius * 1.7,
        y + (smoothNoise(i * 23 + p * 5) - 0.5) * radius * 1.1,
        settings.graphicNodeSize * 0.78,
        settings,
        i * 31 + p,
      );
    }
  }
  ctx.restore();
}

function drawGraphicPacketRain(settings, width, height, amount) {
  const phase = settings.motionPhase || 0;
  const cols = Math.round(7 + amount * 14);
  const rows = Math.round(3 + amount * 9);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let row = 0; row < rows; row += 1) {
    const y = height * (0.16 + row / Math.max(1, rows) * 0.7);
    for (let col = 0; col < cols; col += 1) {
      if (smoothNoise(row * 19 + col * 7 + Math.floor(phase * 24)) < 0.24) continue;
      const x = width * (0.06 + col / Math.max(1, cols - 1) * 0.88) + (smoothNoise(row * 5 + col * 13) - 0.5) * settings.graphicJitter * 0.4;
      ctx.globalAlpha = graphicAlpha(settings, 0.28 + smoothNoise(row * 11 + col * 3) * 0.52);
      drawGraphicPacket(ctx, x, y, settings.graphicNodeSize * (0.75 + amount * 1.2), settings, row * 100 + col);
      if (col % 4 === 0) {
        ctx.strokeStyle = rgba(graphicColor(settings), 0.36 + amount * 0.28);
        ctx.lineWidth = Math.max(1, settings.graphicLineWeight * 0.62);
        drawBrokenLine(ctx, x - settings.graphicLength * 0.22, y, x + settings.graphicLength * 0.35, y, 4, settings.graphicJitter * 0.1);
      }
    }
  }
  ctx.restore();
}

function drawGraphicNodeMap(settings, width, height, amount) {
  const phase = settings.motionPhase || 0;
  const count = Math.round(6 + amount * 18);
  const nodes = Array.from({ length: count }, (_, i) => ({
    x: width * (0.08 + smoothNoise(i * 3.7) * 0.84) + Math.sin(phase * Math.PI * 2 + i) * settings.graphicDrift * 0.12,
    y: height * (0.16 + smoothNoise(i * 6.5) * 0.68) + Math.cos(phase * Math.PI * 2 + i * 1.7) * settings.graphicDrift * 0.08,
  }));
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = rgba(graphicColor(settings), graphicAlpha(settings, 0.42));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight * 0.7);
  setGraphicDash(ctx, settings, 7);
  nodes.forEach((node, index) => {
    const next = nodes[(index + 2 + (index % 3)) % nodes.length];
    if (index % 5 !== 1) drawSteppedTrace(ctx, node.x, node.y, next.x, next.y, 3 + (index % 4), settings.graphicJitter * 0.22, index * 13);
  });
  ctx.setLineDash([]);
  nodes.forEach((node, index) => {
    ctx.globalAlpha = graphicAlpha(settings, 0.44 + (index % 4) * 0.08);
    drawGraphicPacket(ctx, node.x, node.y, settings.graphicNodeSize * (0.9 + amount * 1.1), settings, index);
  });
  ctx.restore();
}

function drawGraphicScanField(settings, width, height, amount) {
  const phase = Math.floor((settings.motionPhase || 0) * 28);
  const lines = Math.round(12 + amount * 42);
  const color = graphicColor(settings);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < lines; i += 1) {
    const y = height * (0.08 + i / Math.max(1, lines - 1) * 0.84);
    const noise = smoothNoise(i * 8.4 + phase);
    if (noise < 0.18) continue;
    ctx.globalAlpha = graphicAlpha(settings, 0.14 + noise * 0.35);
    ctx.fillStyle = i % 3 === 0 ? rgba(settings.meshColor, 0.7) : rgba(color, 0.82);
    const x = width * (0.04 + smoothNoise(i * 5.1) * 0.18);
    const w = width * (0.16 + noise * 0.72);
    const h = Math.max(1, settings.graphicLineWeight * (0.55 + noise));
    ctx.fillRect(x + settings.graphicDrift * noise * 0.25, y, w, h);
  }
  ctx.restore();
}

function drawGraphicContourEcho(settings, width, height, amount) {
  const color = graphicColor(settings);
  const cx = width * (0.5 + settings.graphicDrift / 600);
  const cy = height * 0.52;
  const rings = Math.round(3 + amount * 9);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = rgba(color, graphicAlpha(settings, 0.5));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight * 0.65);
  for (let i = 0; i < rings; i += 1) {
    const r = settings.graphicLength * (0.2 + i * 0.18 + amount * 0.28);
    ctx.globalAlpha = graphicAlpha(settings, 0.26 + (rings - i) / rings * 0.34);
    setGraphicDash(ctx, settings, i);
    ctx.beginPath();
    for (let step = 0; step <= 88; step += 1) {
      const t = (step / 88) * Math.PI * 2;
      const wobble = (smoothNoise(i * 20 + step * 0.8) - 0.5) * settings.graphicJitter * 0.4;
      const x = cx + Math.cos(t) * (r * 1.9 + wobble);
      const y = cy + Math.sin(t) * (r * 0.62 + wobble * 0.35);
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGraphicVoltageSpiral(settings, width, height, amount) {
  const phase = settings.motionPhase || 0;
  const color = graphicColor(settings);
  const cx = width * (0.5 + settings.graphicDrift / 700);
  const cy = height * 0.5;
  const turns = 2.2 + amount * 2.4;
  const points = [];
  for (let i = 0; i < 160; i += 1) {
    const t = i / 159;
    const angle = t * Math.PI * 2 * turns + phase * Math.PI * 2;
    const radius = settings.graphicLength * (0.2 + t * (0.9 + amount * 0.7));
    points.push({
      x: cx + Math.cos(angle) * radius * 1.45,
      y: cy + Math.sin(angle) * radius * 0.55,
    });
  }
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = rgba(color, graphicAlpha(settings, 0.64));
  ctx.lineWidth = Math.max(1, settings.graphicLineWeight);
  setGraphicDash(ctx, settings, 11);
  drawGraphicPolyline(points, settings, 11);
  ctx.setLineDash([]);
  for (let i = 0; i < points.length; i += 18) {
    ctx.globalAlpha = graphicAlpha(settings, 0.42);
    drawGraphicPacket(ctx, points[i].x, points[i].y, settings.graphicNodeSize * (0.85 + amount), settings, i);
  }
  ctx.restore();
}

const graphicModeAliases = {
  "signal-river": "retro-bands",
  "pcb-lanes": "retro-signal",
  "star-burst": "retro-bursts",
  "packet-rain": "retro-snow",
  "node-map": "retro-terminal",
  "scan-field": "retro-dust",
  "contour-echo": "retro-comet",
  "voltage-spiral": "retro-all",
};

function retroGraphicMode(settings) {
  return graphicModeAliases[settings.graphicMode] || settings.graphicMode;
}

function retroGraphicColor(settings) {
  return graphicColor(settings) || "#ffffff";
}

function retroBounds(settings, width, height) {
  const quad = baseQuad(width, height, settings);
  const minX = Math.min(...quad.map((point) => point.x));
  const maxX = Math.max(...quad.map((point) => point.x));
  const minY = Math.min(...quad.map((point) => point.y));
  const maxY = Math.max(...quad.map((point) => point.y));
  const padX = width * 0.08;
  const padY = height * 0.08;
  return {
    minX: Math.max(0, minX - padX),
    maxX: Math.min(width, maxX + padX),
    minY: Math.max(0, minY - padY),
    maxY: Math.min(height, maxY + padY),
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    w: Math.max(1, maxX - minX + padX * 2),
    h: Math.max(1, maxY - minY + padY * 2),
  };
}

function drawRetroPixel(targetCtx, x, y, size, color, alpha = 1) {
  const s = Math.max(1, Math.round(size));
  targetCtx.globalAlpha = Math.min(1, Math.max(0, alpha));
  targetCtx.fillStyle = color;
  targetCtx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, s, s);
}

function drawRetroStar(targetCtx, x, y, radius, color, seed = 0, alpha = 1) {
  const rays = 6 + (seed % 4);
  targetCtx.save();
  targetCtx.globalAlpha = Math.min(1, alpha);
  targetCtx.strokeStyle = color;
  targetCtx.lineWidth = 1;
  targetCtx.lineCap = "square";
  for (let i = 0; i < rays; i += 1) {
    const angle = (i / rays) * Math.PI * 2 + (smoothNoise(seed * 3.1 + i) - 0.5) * 0.16;
    const inner = radius * (0.08 + smoothNoise(seed * 6.2 + i) * 0.12);
    const outer = radius * (0.72 + smoothNoise(seed * 9.4 + i) * 0.46);
    targetCtx.beginPath();
    targetCtx.moveTo(Math.round(x + Math.cos(angle) * inner), Math.round(y + Math.sin(angle) * inner));
    targetCtx.lineTo(Math.round(x + Math.cos(angle) * outer), Math.round(y + Math.sin(angle) * outer));
    targetCtx.stroke();
  }
  targetCtx.restore();
}

function drawRetroDustBands(settings, width, height, amount, variant = 0) {
  const color = retroGraphicColor(settings);
  const phase = Math.floor((settings.motionPhase || 0) * (settings.graphicPulse / 8 + 3));
  const bands = [
    0.012, 0.092, 0.205, 0.356, 0.518, 0.655, 0.792, 0.928,
  ];
  const density = Math.round(32 + amount * 210);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  bands.forEach((band, bandIndex) => {
    const active = smoothNoise(bandIndex * 9.2 + variant * 4 + phase) > 0.18 || bandIndex === 4;
    if (!active) return;
    const yBase = height * band + (smoothNoise(bandIndex * 12.1 + phase) - 0.5) * settings.graphicJitter * 0.6;
    const rowCount = bandIndex === 4 ? 2 + Math.round(amount * 5) : 1 + Math.round(amount * 2);
    for (let row = 0; row < rowCount; row += 1) {
      const y = yBase + (row - rowCount / 2) * Math.max(3, settings.graphicStep * 0.55);
      for (let i = 0; i < density; i += 1) {
        const n = smoothNoise(i * 13.7 + bandIndex * 31 + row * 7 + phase);
        if (n < 0.48 + (1 - amount) * 0.18) continue;
        const x = width * smoothNoise(i * 7.3 + bandIndex * 11 + variant * 19);
        const drift = (smoothNoise(i * 5.1 + phase) - 0.5) * settings.graphicDrift;
        const size = 1 + (n > 0.93 ? 1 : 0) + (settings.graphicNodeSize > 7 && n > 0.97 ? 1 : 0);
        drawRetroPixel(ctx, x + drift, y + (smoothNoise(i * 4.4 + row) - 0.5) * settings.graphicJitter * 0.08, size, color, 0.32 + n * 0.5);
        if (n > 0.965 && settings.graphicLength > 65) {
          ctx.globalAlpha = 0.28 + amount * 0.22;
          ctx.fillStyle = color;
          ctx.fillRect(Math.round(x + drift), Math.round(y), Math.max(3, settings.graphicLength * 0.05), 1);
        }
      }
    }
  });
  ctx.restore();
}

function drawRetroAroundType(settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = Math.floor((settings.motionPhase || 0) * 18);
  const count = Math.round(22 + amount * 90);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < count; i += 1) {
    const side = i % 4;
    const t = smoothNoise(i * 6.1 + phase);
    const x = side < 2
      ? lerpValue(bounds.minX, bounds.maxX, t)
      : (side === 2 ? bounds.minX : bounds.maxX) + (smoothNoise(i * 9.3) - 0.5) * settings.graphicSpread * 0.5;
    const y = side < 2
      ? (side === 0 ? bounds.minY : bounds.maxY) + (smoothNoise(i * 8.2) - 0.5) * settings.graphicSpread * 0.32
      : lerpValue(bounds.minY, bounds.maxY, t);
    const n = smoothNoise(i * 11.6 + phase);
    if (n < 0.34) continue;
    if (n > 0.88) {
      drawRetroStar(ctx, x, y, Math.max(10, settings.graphicLength * (0.1 + amount * 0.16)), color, i + phase, 0.56 + amount * 0.34);
    } else {
      drawRetroPixel(ctx, x, y, 1 + (n > 0.78 ? 1 : 0), color, 0.28 + n * 0.56);
    }
  }
  const lines = Math.round(5 + amount * 17);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.lineCap = "square";
  for (let i = 0; i < lines; i += 1) {
    const y = lerpValue(bounds.minY, bounds.maxY, smoothNoise(i * 4.7 + phase));
    const x = lerpValue(bounds.minX, bounds.maxX, smoothNoise(i * 8.4));
    const length = settings.graphicLength * (0.18 + smoothNoise(i * 5.9) * 0.55);
    ctx.globalAlpha = 0.22 + amount * 0.42;
    drawBrokenLine(ctx, x - length, y, x + length, y + (smoothNoise(i * 13.8) - 0.5) * 8, 5 + (i % 4), settings.graphicJitter * 0.08);
  }
  ctx.restore();
}

function drawRetroSignalRows(settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = Math.floor((settings.motionPhase || 0) * 22);
  const rows = Math.round(5 + amount * 16);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.lineCap = "square";
  for (let row = 0; row < rows; row += 1) {
    const y = lerpValue(bounds.minY - height * 0.08, bounds.maxY + height * 0.08, row / Math.max(1, rows - 1))
      + (smoothNoise(row * 5.4 + phase) - 0.5) * settings.graphicJitter * 0.28;
    const segments = Math.round(5 + amount * 13);
    for (let s = 0; s < segments; s += 1) {
      const hit = smoothNoise(row * 13.2 + s * 9.7 + phase);
      if (hit < 0.36) continue;
      const x = width * smoothNoise(row * 7.6 + s * 3.2);
      const len = Math.max(4, settings.graphicLength * (0.05 + hit * 0.16));
      ctx.globalAlpha = 0.18 + hit * 0.45;
      ctx.lineWidth = hit > 0.92 ? 2 : 1;
      drawBrokenLine(ctx, x, y, x + len, y, 2 + (s % 3), settings.graphicJitter * 0.05);
    }
  }
  ctx.restore();
}

function drawRetroComet(settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = settings.motionPhase || 0;
  const y = bounds.cy + (smoothNoise(Math.floor(phase * 16) + 4.2) - 0.5) * settings.graphicSpread * 0.24;
  const start = Math.max(0, bounds.minX - settings.graphicLength * (0.9 + amount));
  const end = Math.min(width, bounds.maxX + settings.graphicLength * (0.6 + amount));
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.lineCap = "square";
  for (let i = 0; i < 8 + amount * 14; i += 1) {
    const offset = (i - 4) * Math.max(4, settings.graphicStep * 0.55) + (smoothNoise(i * 8.1) - 0.5) * settings.graphicJitter * 0.2;
    ctx.globalAlpha = 0.1 + amount * 0.26 + smoothNoise(i * 5.2) * 0.28;
    drawBrokenLine(ctx, start, y + offset, end, y + offset + (smoothNoise(i * 9.8) - 0.5) * 10, 10 + (i % 5), settings.graphicJitter * 0.16);
  }
  [0.18, 0.48, 0.78].forEach((t, index) => {
    drawRetroStar(ctx, lerpValue(bounds.minX, bounds.maxX, t), y + (index - 1) * bounds.h * 0.18, settings.graphicLength * (0.12 + amount * 0.11), color, index * 17 + Math.floor(phase * 20), 0.55 + amount * 0.3);
  });
  ctx.restore();
}

function drawRetroTerminalField(settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const phase = Math.floor((settings.motionPhase || 0) * 18);
  const cols = Math.round(14 + amount * 32);
  const rows = Math.round(4 + amount * 9);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (let row = 0; row < rows; row += 1) {
    const y = height * (0.16 + row / Math.max(1, rows - 1) * 0.72);
    for (let col = 0; col < cols; col += 1) {
      const n = smoothNoise(row * 17.3 + col * 5.9 + phase);
      if (n < 0.55) continue;
      const x = width * (0.04 + col / Math.max(1, cols - 1) * 0.92);
      if (n > 0.92) {
        drawRetroPixel(ctx, x, y, Math.max(1, settings.graphicNodeSize * 0.42), color, 0.55 + amount * 0.32);
      } else {
        drawRetroPixel(ctx, x, y, 1, color, 0.22 + n * 0.28);
      }
    }
  }
  ctx.restore();
}

function graphicPhaseBucket(settings) {
  const reactivePlaying = controls.audioReactiveToggle?.checked && audioEngine.state.hasTrack && audioEngine.state.playing;
  if (!settings.motionActive && !reactivePlaying) return 0;
  const autoBudget = settings.motionAutoQuality && !isExporting && (state.motion.playing || reactivePlaying) && lastRenderCost > 32;
  if (autoBudget && lastRenderCost > 52) return Math.floor((settings.motionPhase || 0) * 2);
  const buckets = autoBudget ? Math.max(3, settings.graphicPulse / 18) : Math.max(4, settings.graphicPulse / 8);
  return Math.floor((settings.motionPhase || 0) * buckets);
}

function retroGraphicScale(width, height) {
  if (isExporting) return 1;
  const autoBudget = controls.motionAutoQualityToggle?.checked && (state.motion.playing || audioEngine.state.playing) && lastRenderCost > 32;
  const largest = Math.max(width, height);
  if (autoBudget) {
    if (largest > 1800) return 0.24;
    if (largest > 1200) return 0.3;
    if (largest > 820) return 0.38;
    return 0.48;
  }
  if (largest > 1800) return 0.42;
  if (largest > 1200) return 0.52;
  if (largest > 820) return 0.64;
  return 0.78;
}

function retroGraphicCacheKey(settings, width, height, mode, scale) {
  const handles = (settings.handles || state.handles)
    .map((point) => `${Math.round(point.x * 100)}:${Math.round(point.y * 100)}`)
    .join(",");
  return [
    "retro", mode, Math.round(width), Math.round(height), scale.toFixed(2),
    Math.round(settings.graphicDensity), Math.round(settings.graphicLineWeight * 10),
    Math.round(settings.graphicPulse), Math.round(settings.graphicJitter),
    Math.round(settings.graphicLength), Math.round(settings.graphicSpread),
    Math.round(settings.graphicStep), Math.round(settings.graphicDash),
    Math.round(settings.graphicDrift), Math.round(settings.graphicNodeSize),
    settings.graphicColor, settings.layoutMode, Math.round(settings.layoutSplit),
    Math.round(settings.layoutTilt), Math.round(settings.layoutInset), handles,
    graphicPhaseBucket(settings),
  ].join("|");
}

function drawRetroPixelTo(targetCtx, x, y, size, color, alpha = 1) {
  const s = Math.max(1, Math.round(size));
  targetCtx.globalAlpha = Math.min(1, Math.max(0, alpha));
  targetCtx.fillStyle = color;
  targetCtx.fillRect(Math.round(x), Math.round(y), s, s);
}

function drawRetroStarTo(targetCtx, x, y, radius, color, seed = 0, alpha = 1) {
  const rays = 5 + (seed % 4);
  targetCtx.save();
  targetCtx.globalAlpha = Math.min(1, alpha);
  targetCtx.strokeStyle = color;
  targetCtx.lineWidth = 1;
  targetCtx.lineCap = "square";
  for (let i = 0; i < rays; i += 1) {
    const angle = (i / rays) * Math.PI * 2 + (smoothNoise(seed * 3.1 + i) - 0.5) * 0.18;
    const inner = radius * (0.06 + smoothNoise(seed * 4.2 + i) * 0.1);
    const outer = radius * (0.62 + smoothNoise(seed * 6.4 + i) * 0.48);
    targetCtx.beginPath();
    targetCtx.moveTo(Math.round(x + Math.cos(angle) * inner), Math.round(y + Math.sin(angle) * inner));
    targetCtx.lineTo(Math.round(x + Math.cos(angle) * outer), Math.round(y + Math.sin(angle) * outer));
    targetCtx.stroke();
  }
  targetCtx.restore();
}

function drawBrokenLineTo(targetCtx, x1, y1, x2, y2, segments, jitter, seed = 0) {
  for (let i = 0; i < segments; i += 1) {
    if ((i + seed) % 3 === 1) continue;
    const t0 = i / segments;
    const t1 = Math.min(1, (i + 0.62) / segments);
    targetCtx.beginPath();
    targetCtx.moveTo(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0 + (smoothNoise(seed + i * 4.2) - 0.5) * jitter);
    targetCtx.lineTo(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1 + (smoothNoise(seed + i * 6.4) - 0.5) * jitter);
    targetCtx.stroke();
  }
}

function drawRetroDustBandsTo(targetCtx, settings, width, height, amount, variant = 0) {
  const color = retroGraphicColor(settings);
  const phase = graphicPhaseBucket(settings);
  const bands = [0.015, 0.105, 0.205, 0.355, 0.515, 0.66, 0.79, 0.928];
  const density = Math.round(16 + amount * 84);
  bands.forEach((band, bandIndex) => {
    const active = smoothNoise(bandIndex * 9.2 + variant * 4 + phase) > 0.16 || bandIndex === 4;
    if (!active) return;
    const yBase = height * band + (smoothNoise(bandIndex * 12.1 + phase) - 0.5) * settings.graphicJitter * 0.45;
    const rowCount = bandIndex === 4 ? 2 + Math.round(amount * 3) : 1 + Math.round(amount * 1.4);
    for (let row = 0; row < rowCount; row += 1) {
      const y = yBase + (row - rowCount / 2) * Math.max(2, settings.graphicStep * 0.48);
      for (let i = 0; i < density; i += 1) {
        const n = smoothNoise(i * 13.7 + bandIndex * 31 + row * 7 + phase);
        if (n < 0.5 + (1 - amount) * 0.15) continue;
        const x = width * smoothNoise(i * 7.3 + bandIndex * 11 + variant * 19);
        const drift = (smoothNoise(i * 5.1 + phase) - 0.5) * settings.graphicDrift;
        const size = 1 + (n > 0.94 ? 1 : 0);
        drawRetroPixelTo(targetCtx, x + drift, y + (smoothNoise(i * 4.4 + row) - 0.5) * settings.graphicJitter * 0.06, size, color, 0.24 + n * 0.55);
        if (n > 0.975 && settings.graphicLength > 40) {
          targetCtx.globalAlpha = 0.24 + amount * 0.2;
          targetCtx.fillStyle = color;
          targetCtx.fillRect(Math.round(x + drift), Math.round(y), Math.max(2, settings.graphicLength * 0.045), 1);
        }
      }
    }
  });
}

function drawRetroAroundTypeTo(targetCtx, settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = graphicPhaseBucket(settings);
  const count = Math.round(16 + amount * 48);
  targetCtx.strokeStyle = color;
  targetCtx.lineWidth = Math.max(1, settings.graphicLineWeight);
  for (let i = 0; i < count; i += 1) {
    const side = i % 4;
    const t = smoothNoise(i * 6.1 + phase);
    const x = side < 2
      ? lerpValue(bounds.minX, bounds.maxX, t)
      : (side === 2 ? bounds.minX : bounds.maxX) + (smoothNoise(i * 9.3) - 0.5) * settings.graphicSpread * 0.35;
    const y = side < 2
      ? (side === 0 ? bounds.minY : bounds.maxY) + (smoothNoise(i * 8.2) - 0.5) * settings.graphicSpread * 0.24
      : lerpValue(bounds.minY, bounds.maxY, t);
    const n = smoothNoise(i * 11.6 + phase);
    if (n < 0.4) continue;
    if (n > 0.86) drawRetroStarTo(targetCtx, x, y, Math.max(8, settings.graphicLength * (0.08 + amount * 0.13)), color, i + phase, 0.48 + amount * 0.34);
    else drawRetroPixelTo(targetCtx, x, y, 1 + (n > 0.8 ? 1 : 0), color, 0.22 + n * 0.48);
  }
}

function drawRetroSignalRowsTo(targetCtx, settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = graphicPhaseBucket(settings);
  const rows = Math.round(4 + amount * 9);
  targetCtx.strokeStyle = color;
  targetCtx.lineCap = "square";
  for (let row = 0; row < rows; row += 1) {
    const y = lerpValue(bounds.minY - height * 0.08, bounds.maxY + height * 0.08, row / Math.max(1, rows - 1))
      + (smoothNoise(row * 5.4 + phase) - 0.5) * settings.graphicJitter * 0.18;
    const segments = Math.round(4 + amount * 8);
    for (let s = 0; s < segments; s += 1) {
      const hit = smoothNoise(row * 13.2 + s * 9.7 + phase);
      if (hit < 0.4) continue;
      const x = width * smoothNoise(row * 7.6 + s * 3.2);
      const len = Math.max(3, settings.graphicLength * (0.04 + hit * 0.14));
      targetCtx.globalAlpha = 0.16 + hit * 0.42;
      targetCtx.lineWidth = hit > 0.92 ? 2 : 1;
      drawBrokenLineTo(targetCtx, x, y, x + len, y, 2 + (s % 3), settings.graphicJitter * 0.03, s + row);
    }
  }
}

function drawRetroCometTo(targetCtx, settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const bounds = retroBounds(settings, width, height);
  const phase = graphicPhaseBucket(settings);
  const y = bounds.cy + (smoothNoise(phase + 4.2) - 0.5) * settings.graphicSpread * 0.16;
  const start = Math.max(0, bounds.minX - settings.graphicLength * (0.7 + amount));
  const end = Math.min(width, bounds.maxX + settings.graphicLength * (0.5 + amount));
  targetCtx.strokeStyle = color;
  targetCtx.lineWidth = 1;
  targetCtx.lineCap = "square";
  for (let i = 0; i < 5 + amount * 8; i += 1) {
    const offset = (i - 3) * Math.max(3, settings.graphicStep * 0.45) + (smoothNoise(i * 8.1) - 0.5) * settings.graphicJitter * 0.12;
    targetCtx.globalAlpha = 0.08 + amount * 0.22 + smoothNoise(i * 5.2) * 0.24;
    drawBrokenLineTo(targetCtx, start, y + offset, end, y + offset + (smoothNoise(i * 9.8) - 0.5) * 7, 8 + (i % 4), settings.graphicJitter * 0.08, i);
  }
  [0.18, 0.5, 0.78].forEach((t, index) => {
    drawRetroStarTo(targetCtx, lerpValue(bounds.minX, bounds.maxX, t), y + (index - 1) * bounds.h * 0.16, settings.graphicLength * (0.1 + amount * 0.09), color, index * 17 + phase, 0.5 + amount * 0.28);
  });
}

function drawRetroTerminalFieldTo(targetCtx, settings, width, height, amount) {
  const color = retroGraphicColor(settings);
  const phase = graphicPhaseBucket(settings);
  const cols = Math.round(10 + amount * 22);
  const rows = Math.round(3 + amount * 7);
  for (let row = 0; row < rows; row += 1) {
    const y = height * (0.16 + row / Math.max(1, rows - 1) * 0.72);
    for (let col = 0; col < cols; col += 1) {
      const n = smoothNoise(row * 17.3 + col * 5.9 + phase);
      if (n < 0.57) continue;
      const x = width * (0.04 + col / Math.max(1, cols - 1) * 0.92);
      drawRetroPixelTo(targetCtx, x, y, n > 0.92 ? Math.max(1, settings.graphicNodeSize * 0.35) : 1, color, n > 0.92 ? 0.54 + amount * 0.28 : 0.18 + n * 0.26);
    }
  }
}

function getFastRetroGraphicCanvas(settings, width, height, mode, amount) {
  const scale = retroGraphicScale(width, height);
  const key = retroGraphicCacheKey(settings, width, height, mode, scale);
  const cached = graphicLayerCache.get(key);
  if (cached) return cached;

  const layer = document.createElement("canvas");
  layer.width = Math.max(1, Math.round(width * scale));
  layer.height = Math.max(1, Math.round(height * scale));
  const g = layer.getContext("2d", { alpha: true });
  g.imageSmoothingEnabled = false;
  const local = {
    ...settings,
    graphicLength: settings.graphicLength * scale,
    graphicSpread: settings.graphicSpread * scale,
    graphicStep: Math.max(2, settings.graphicStep * scale),
    graphicJitter: settings.graphicJitter * scale,
    graphicDrift: settings.graphicDrift * scale,
    graphicLineWeight: Math.max(1, settings.graphicLineWeight * scale),
    graphicNodeSize: Math.max(1, settings.graphicNodeSize * scale),
  };
  const w = layer.width;
  const h = layer.height;
  g.clearRect(0, 0, w, h);
  g.globalCompositeOperation = "source-over";
  if (mode === "retro-dust") {
    drawRetroDustBandsTo(g, local, w, h, amount, 1);
  } else if (mode === "retro-bands") {
    drawRetroDustBandsTo(g, local, w, h, amount, 2);
    drawRetroSignalRowsTo(g, local, w, h, amount);
  } else if (mode === "retro-bursts") {
    drawRetroDustBandsTo(g, local, w, h, amount * 0.72, 3);
    drawRetroAroundTypeTo(g, local, w, h, amount);
  } else if (mode === "retro-snow") {
    drawRetroDustBandsTo(g, { ...local, graphicSpread: Math.max(local.graphicSpread, 160 * scale) }, w, h, amount, 4);
    drawRetroTerminalFieldTo(g, local, w, h, amount * 0.82);
  } else if (mode === "retro-signal") {
    drawRetroSignalRowsTo(g, local, w, h, amount);
    drawRetroAroundTypeTo(g, local, w, h, amount * 0.65);
  } else if (mode === "retro-comet") {
    drawRetroDustBandsTo(g, local, w, h, amount * 0.58, 5);
    drawRetroCometTo(g, local, w, h, amount);
  } else if (mode === "retro-terminal") {
    drawRetroTerminalFieldTo(g, local, w, h, amount);
    drawRetroSignalRowsTo(g, local, w, h, amount * 0.58);
  } else if (mode === "retro-all") {
    drawRetroDustBandsTo(g, local, w, h, amount, 6);
    drawRetroSignalRowsTo(g, local, w, h, amount);
    drawRetroAroundTypeTo(g, local, w, h, amount);
    drawRetroCometTo(g, local, w, h, amount * 0.68);
  }

  graphicLayerCache.set(key, layer);
  return layer;
}

function drawGraphicProcedural(settings) {
  const mode = retroGraphicMode(settings);
  const amount = Math.max(0, settings.graphicDensity) / 140;
  const layerAlpha = Math.max(0, settings.graphicAlphaMultiplier ?? 1);
  if (settings.lettersOnly || mode === "off" || amount <= 0.005 || layerAlpha <= 0.005) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const autoBudget = settings.motionAutoQuality && !isExporting && (state.motion.playing || audioEngine.state.playing) && lastRenderCost > 32;
  if (settings.graphicGlow > 0 && !autoBudget) {
    ctx.save();
    ctx.filter = `blur(${Math.max(1, settings.graphicGlow * 0.08)}px)`;
    ctx.globalAlpha = Math.min(0.45, settings.graphicGlow / 160) * layerAlpha;
    drawGraphicProcedural({ ...settings, graphicGlow: 0, graphicLineWeight: settings.graphicLineWeight * 1.4 });
    ctx.restore();
  }
  if (mode.startsWith("retro-")) {
    const layer = getFastRetroGraphicCanvas(settings, width, height, mode, amount);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = layerAlpha;
    ctx.drawImage(layer, 0, 0, width, height);
    ctx.restore();
  } else if (mode === "signal-river") drawGraphicSignalRiver(settings, width, height, amount);
  else if (mode === "pcb-lanes") drawGraphicPcbLanes(settings, width, height, amount);
  else if (mode === "star-burst") drawGraphicStarField(settings, width, height, amount);
  else if (mode === "packet-rain") drawGraphicPacketRain(settings, width, height, amount);
  else if (mode === "node-map") drawGraphicNodeMap(settings, width, height, amount);
  else if (mode === "scan-field") drawGraphicScanField(settings, width, height, amount);
  else if (mode === "contour-echo") drawGraphicContourEcho(settings, width, height, amount);
  else if (mode === "voltage-spiral") drawGraphicVoltageSpiral(settings, width, height, amount);
}

function drawGraphicUserStrokes(settings) {
  const strokes = settings.graphicStrokesOverride || state.graphicStrokes;
  const layerAlpha = Math.max(0, settings.graphicAlphaMultiplier ?? 1);
  if (settings.lettersOnly || !strokes.length || layerAlpha <= 0.005) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const retro = retroGraphicMode(settings).startsWith("retro-");
  const liveLimit = settings.motionAutoQuality && !isExporting && (state.motion.playing || audioEngine.state.playing)
    ? (lastRenderCost > 46 ? 34 : 64)
    : 140;
  ctx.save();
  ctx.globalCompositeOperation = retro ? "source-over" : "screen";
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  strokes.slice(-liveLimit).forEach((stroke, strokeIndex) => {
    const points = (stroke.points || []).map((point) => ({
      x: point.u * width,
      y: point.v * height,
    }));
    if (!points.length) return;
    const localSettings = {
      ...settings,
      graphicColor: stroke.color || settings.graphicColor,
      graphicLineWeight: stroke.weight || settings.graphicLineWeight,
      graphicNodeSize: stroke.nodeSize || settings.graphicNodeSize,
      graphicJitter: stroke.jitter ?? settings.graphicJitter,
      graphicDash: stroke.dash ?? settings.graphicDash,
    };
    const color = stroke.color || (retro ? retroGraphicColor(settings) : graphicColor(settings));
    const ageAlpha = 0.48 + strokeIndex / Math.max(1, strokes.length) * 0.34;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1, localSettings.graphicLineWeight);
    ctx.globalAlpha = retro ? Math.min(0.92, 0.4 + ageAlpha * 0.52) * layerAlpha : graphicAlpha(settings, ageAlpha);

    if (stroke.mode === "star") {
      points.forEach((point, index) => {
        if (index % 3 === 0) {
          if (retro) drawRetroStar(ctx, point.x, point.y, Math.max(12, localSettings.graphicLength * 0.18), color, stroke.seed + index * 9, 0.8 * layerAlpha);
          else drawElectricStar(ctx, point.x, point.y, Math.max(12, localSettings.graphicLength * 0.22), stroke.seed + index * 9);
        }
      });
    } else if (stroke.mode === "flashburst") {
      const point = points[0];
      const size = Math.max(6, Number(stroke.size || localSettings.graphicLength * 0.44));
      const rays = Math.max(3, Math.round(Number(stroke.rays || 9)));
      const trail = Math.max(0, Number(stroke.trail || localSettings.graphicDash));
      const style = stroke.flashStyle || "retro";
      ctx.setLineDash(style === "scanner" ? [Math.max(8, trail * 0.32), Math.max(3, trail * 0.1)] : []);
      ctx.lineWidth = Math.max(1, localSettings.graphicLineWeight * (style === "security" ? 1.4 : 1));
      for (let ray = 0; ray < rays; ray += 1) {
        const angle = (ray / rays) * Math.PI * 2 + (smoothNoise(stroke.seed + ray * 13.7) - 0.5) * Number(stroke.entropy || 0.38);
        const outer = size * (0.55 + smoothNoise(stroke.seed + ray * 8.9) * 0.95);
        const inner = style === "security" ? size * 0.18 : size * 0.08;
        const x0 = point.x + Math.cos(angle) * inner;
        const y0 = point.y + Math.sin(angle) * inner;
        const x1 = point.x + Math.cos(angle) * (outer + trail * 0.18);
        const y1 = point.y + Math.sin(angle) * (outer + trail * 0.18);
        if (style === "electric") {
          drawBrokenLine(ctx, x0, y0, x1, y1, 4 + (ray % 4), localSettings.graphicJitter * 0.22 + size * 0.08);
        } else if (style === "scanner") {
          drawSteppedTrace(ctx, x0, y0, x1, y1, 5 + (ray % 5), localSettings.graphicJitter * 0.12, stroke.seed + ray * 19);
        } else {
          ctx.beginPath();
          ctx.moveTo(Math.round(x0), Math.round(y0));
          ctx.lineTo(Math.round(x1), Math.round(y1));
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      const dustCount = style === "security" ? rays * 2 : style === "dust" ? rays * 3 : rays;
      for (let dot = 0; dot < dustCount; dot += 1) {
        const angle = smoothNoise(stroke.seed + dot * 5.1) * Math.PI * 2;
        const radius = size * (0.15 + smoothNoise(stroke.seed + dot * 7.6) * 0.95);
        const dotSize = style === "security"
          ? Math.max(2, localSettings.graphicNodeSize * (0.7 + smoothNoise(stroke.seed + dot) * 1.4))
          : Math.max(1, localSettings.graphicNodeSize * (0.22 + smoothNoise(stroke.seed + dot) * 0.72));
        drawRetroPixel(ctx, point.x + Math.cos(angle) * radius, point.y + Math.sin(angle) * radius, dotSize, color, 0.2 + ageAlpha * 0.42);
      }
      if (style === "retro" || style === "electric") {
        drawRetroStar(ctx, point.x, point.y, size * 0.54, color, stroke.seed + 91, 0.54 * layerAlpha);
      }
    } else if (stroke.mode === "packet") {
      points.forEach((point, index) => {
        if (index % 2 !== 0) return;
        const size = Math.max(1, localSettings.graphicNodeSize * (0.5 + smoothNoise(stroke.seed + index) * 0.9));
        if (retro) {
          drawRetroPixel(ctx, point.x + (smoothNoise(index * 4.2) - 0.5) * localSettings.graphicJitter * 0.12, point.y, size, color, 0.62 * layerAlpha);
          if (index % 8 === 0) {
            ctx.globalAlpha = 0.34 * layerAlpha;
            ctx.fillRect(Math.round(point.x), Math.round(point.y), Math.max(3, localSettings.graphicLength * 0.035), 1);
          }
        } else {
          drawGraphicPacket(ctx, point.x, point.y, localSettings.graphicNodeSize * 1.25, localSettings, stroke.seed + index);
        }
      });
    } else if (stroke.mode === "node") {
      ctx.setLineDash(retro ? [Math.max(5, localSettings.graphicLength * 0.06), 5] : []);
      if (points.length > 1) {
        ctx.beginPath();
        points.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.stroke();
      }
      ctx.setLineDash([]);
      points.forEach((point, index) => {
        if (index % 4 === 0 || index === points.length - 1) {
          if (retro) drawRetroPixel(ctx, point.x - 1, point.y - 1, Math.max(2, localSettings.graphicNodeSize * 0.7), color, 0.8 * layerAlpha);
          else drawGraphicPacket(ctx, point.x, point.y, localSettings.graphicNodeSize * 1.35, localSettings, stroke.seed + index);
        }
      });
    } else if (stroke.mode === "trace") {
      ctx.setLineDash([Math.max(8, localSettings.graphicDash * 0.22), Math.max(4, localSettings.graphicDash * 0.11)]);
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const point = points[i];
        drawBrokenLine(ctx, prev.x, prev.y, point.x, prev.y + (point.y - prev.y) * 0.18, 3 + (i % 3), localSettings.graphicJitter * 0.08);
      }
      ctx.setLineDash([]);
    } else if (stroke.mode === "lightning") {
      ctx.setLineDash([]);
      ctx.lineWidth = Math.max(1, localSettings.graphicLineWeight * 0.9);
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const point = points[i];
        drawBrokenLine(ctx, prev.x, prev.y, point.x, point.y, 5 + (i % 4), localSettings.graphicJitter * 0.32 + 14);
        if (i % 5 === 0) {
          drawRetroStar(ctx, point.x, point.y, Math.max(7, localSettings.graphicNodeSize * 1.9), color, stroke.seed + i * 13, 0.42 * layerAlpha);
        }
      }
    } else if (stroke.mode === "scanline") {
      ctx.setLineDash([Math.max(10, localSettings.graphicDash * 0.28), Math.max(4, localSettings.graphicDash * 0.1)]);
      points.forEach((point, index) => {
        if (index % 2 !== 0) return;
        const length = Math.max(28, localSettings.graphicLength * (0.42 + smoothNoise(stroke.seed + index) * 0.7));
        const y = point.y + (smoothNoise(index * 5.7 + stroke.seed) - 0.5) * localSettings.graphicJitter * 0.16;
        drawSteppedTrace(ctx, point.x - length * 0.5, y, point.x + length * 0.5, y + (smoothNoise(index * 9.1) - 0.5) * 16, 5 + (index % 7), localSettings.graphicJitter * 0.12, stroke.seed + index);
      });
      ctx.setLineDash([]);
    } else if (stroke.mode === "orbitdust") {
      points.forEach((point, index) => {
        if (index % 2 !== 0) return;
        const count = 3 + (index % 5);
        const radius = Math.max(5, localSettings.graphicNodeSize * 1.4 + smoothNoise(stroke.seed + index) * localSettings.graphicSpread * 0.08);
        for (let j = 0; j < count; j += 1) {
          const angle = (j / count) * Math.PI * 2 + smoothNoise(stroke.seed + index * 4 + j) * 0.7;
          const size = Math.max(1, localSettings.graphicNodeSize * (0.34 + smoothNoise(index * 8 + j) * 0.62));
          drawRetroPixel(ctx, point.x + Math.cos(angle) * radius, point.y + Math.sin(angle) * radius * 0.62, size, color, 0.18 + ageAlpha * 0.45);
        }
      });
    } else {
      ctx.setLineDash([]);
      for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const point = points[i];
        drawSteppedTrace(ctx, prev.x, prev.y, point.x, point.y, Math.max(3, Math.round(localSettings.graphicStep * 0.5)), localSettings.graphicJitter * 0.18, stroke.seed + i * 9);
      }
      points.forEach((point, index) => {
        if (index % 8 === 0) {
          if (retro) drawRetroStar(ctx, point.x, point.y, Math.max(6, localSettings.graphicNodeSize * 1.6), color, stroke.seed + index, 0.45 * layerAlpha);
          else drawGraphicPacket(ctx, point.x, point.y, localSettings.graphicNodeSize, localSettings, stroke.seed + index);
        }
      });
    }
  });
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGraphicLayer(settings) {
  drawGraphicProcedural(settings);
  drawGraphicUserStrokes(settings);
}

function graphicSettingsFromSnapshot(baseSettings, side, alpha) {
  const snapshot = state.keyframes?.[side];
  if (!snapshot) return null;
  const values = snapshot.controls || {};
  const layerSettings = {
    ...baseSettings,
    graphicAlphaMultiplier: alpha,
    graphicStrokesOverride: snapshot.graphicStrokes || [],
  };
  graphicRangeIds.forEach((id) => {
    if (values[id] === undefined) return;
    const numeric = Number(values[id]);
    if (Number.isFinite(numeric)) layerSettings[id] = numeric;
  });
  if (values.graphicMode !== undefined) layerSettings.graphicMode = values.graphicMode;
  if (values.graphicBrushMode !== undefined) layerSettings.graphicBrushMode = values.graphicBrushMode;
  if (values.graphicColor !== undefined) layerSettings.graphicColor = values.graphicColor;
  if (values.strokeColor !== undefined) layerSettings.strokeColor = values.strokeColor;
  if (values.meshColor !== undefined) layerSettings.meshColor = values.meshColor;
  if (values.layoutMode !== undefined) layerSettings.layoutMode = values.layoutMode;
  layoutRangeIds.forEach((id) => {
    if (values[id] === undefined) return;
    const numeric = Number(values[id]);
    if (Number.isFinite(numeric)) layerSettings[id] = numeric;
  });
  const hasGraphicPayload = retroGraphicMode(layerSettings) !== "off"
    || Math.max(0, layerSettings.graphicDensity || 0) > 0.5
    || Boolean(layerSettings.graphicStrokesOverride.length);
  layerSettings.lettersOnly = hasGraphicPayload ? false : Boolean(values.lettersOnlyToggle);
  return layerSettings;
}

function graphicLayerHasContent(settings) {
  if (!settings) return false;
  const hasProcedural = retroGraphicMode(settings) !== "off" && Math.max(0, settings.graphicDensity || 0) > 0.5;
  const hasStrokes = Boolean((settings.graphicStrokesOverride || []).length);
  return hasProcedural || hasStrokes;
}

function drawMorphedGraphicLayer(settings) {
  // A/B transition is parameter-driven: graphic ranges, colors and modes are
  // already folded into `settings` by applyKeyframeSettings. Drawing both
  // snapshot layers here would become a visual cross-fade, not a parameter
  // morph, and one preset could appear to cover/eat the other.
  drawGraphicLayer(settings);
}

function electricPointBounds(points) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!points.length) return { minX: width * 0.2, maxX: width * 0.8, minY: height * 0.35, maxY: height * 0.65 };
  return points.reduce((bounds, point) => ({
    minX: Math.min(bounds.minX, point.x),
    maxX: Math.max(bounds.maxX, point.x),
    minY: Math.min(bounds.minY, point.y),
    maxY: Math.max(bounds.maxY, point.y),
  }), { minX: width, maxX: 0, minY: height, maxY: 0 });
}

function drawSteppedTrace(targetCtx, x1, y1, x2, y2, steps, jitter, seed) {
  targetCtx.beginPath();
  targetCtx.moveTo(x1, y1);
  let y = y1;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const nextX = lerpValue(x1, x2, t);
    const midX = lerpValue(x1, x2, (i - 0.5) / steps);
    const nextY = lerpValue(y1, y2, t) + (smoothNoise(seed + i * 5.1) - 0.5) * jitter;
    targetCtx.lineTo(midX, y);
    targetCtx.lineTo(midX, nextY);
    targetCtx.lineTo(nextX, nextY);
    y = nextY;
  }
  targetCtx.stroke();
}

function drawIonTrailLayer(settings, points) {
  if (!electricModeMatches(settings, "iontrail")) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const bounds = electricPointBounds(points);
  const phase = settings.motionPhase || 0;
  const amount = Math.max(settings.electricCurrent, settings.electricVoltage, 40) / 140;
  const rows = Math.round(5 + amount * 10);
  const left = Math.max(0, bounds.minX - width * (0.22 + amount * 0.08));
  const right = Math.min(width, bounds.maxX + width * (0.24 + amount * 0.08));
  const top = Math.max(0, bounds.minY - height * (0.16 + amount * 0.04));
  const bottom = Math.min(height, bounds.maxY + height * (0.16 + amount * 0.04));

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  for (let i = 0; i < rows; i += 1) {
    const t = rows <= 1 ? 0.5 : i / (rows - 1);
    const y = lerpValue(top, bottom, t) + (smoothNoise(i * 9.3) - 0.5) * height * 0.025;
    const drift = (smoothNoise(i * 4.7 + Math.floor(phase * 12)) - 0.5) * 34 * amount;
    ctx.globalAlpha = 0.18 + amount * 0.38;
    ctx.strokeStyle = i % 2 ? rgba(settings.meshColor, 0.82) : rgba(settings.strokeColor, 0.86);
    ctx.lineWidth = Math.max(1, 0.8 + amount * 2.6);
    ctx.setLineDash(i % 3 === 0 ? [18 + amount * 18, 8, 2, 8] : [32, 10]);
    drawSteppedTrace(ctx, left + drift, y, right + drift * 0.4, y + (smoothNoise(i * 2.5) - 0.5) * 36 * amount, 7 + (i % 5), 22 + amount * 34, i * 17 + phase * 12);

    const packets = 2 + (i % 4);
    for (let j = 0; j < packets; j += 1) {
      const pt = (phase * (0.35 + amount) + j / packets + smoothNoise(i * 13 + j)) % 1;
      const x = lerpValue(left, right, pt);
      const size = 3 + amount * 7 + smoothNoise(i * 19 + j * 4) * 4;
      ctx.globalAlpha = 0.22 + amount * 0.5;
      ctx.fillStyle = j % 2 ? settings.meshColor : settings.strokeColor;
      ctx.fillRect(x - size * 0.5, y - size * 0.5, size, size);
    }
  }
  ctx.setLineDash([]);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawBusGridLayer(settings, points) {
  if (!electricModeMatches(settings, "busgrid")) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const bounds = electricPointBounds(points);
  const amount = Math.max(settings.electricTraces, settings.electricVoltage, 45) / 140;
  const padX = width * (0.08 + amount * 0.06);
  const padY = height * (0.08 + amount * 0.05);
  const left = Math.max(8, bounds.minX - padX);
  const right = Math.min(width - 8, bounds.maxX + padX);
  const top = Math.max(8, bounds.minY - padY);
  const bottom = Math.min(height - 8, bounds.maxY + padY);
  const rails = 4 + Math.round(amount * 5);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";
  ctx.strokeStyle = rgba(settings.meshColor, 0.64 + amount * 0.22);
  ctx.fillStyle = rgba(settings.strokeColor, 0.7);
  ctx.lineWidth = Math.max(1, 1 + amount * 2.4);
  ctx.globalAlpha = 0.32 + amount * 0.34;

  for (let i = 0; i < rails; i += 1) {
    const y = lerpValue(top, bottom, rails <= 1 ? 0.5 : i / (rails - 1));
    const notch = (i % 2 ? -1 : 1) * (18 + amount * 34);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(left + (right - left) * 0.26, y);
    ctx.lineTo(left + (right - left) * 0.26, y + notch * 0.38);
    ctx.lineTo(left + (right - left) * 0.54, y + notch * 0.38);
    ctx.lineTo(left + (right - left) * 0.54, y - notch * 0.28);
    ctx.lineTo(right, y - notch * 0.28);
    ctx.stroke();
  }

  points.forEach((point, index) => {
    const sideX = index % 2 ? right : left;
    const elbowX = lerpValue(point.x, sideX, 0.54);
    ctx.strokeStyle = index % 2 ? rgba(settings.strokeColor, 0.78) : rgba(settings.meshColor, 0.78);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(elbowX, point.y);
    ctx.lineTo(elbowX, index % 3 ? top : bottom);
    ctx.stroke();

    const pad = 5 + amount * 8 + (index % 3) * 2;
    ctx.fillStyle = index % 2 ? settings.meshColor : settings.strokeColor;
    ctx.globalAlpha = 0.36 + amount * 0.4;
    ctx.fillRect(point.x - pad * 0.5, point.y - pad * 0.5, pad, pad);
    if (index % 4 === 0) {
      ctx.beginPath();
      ctx.moveTo(point.x + pad * 1.3, point.y);
      ctx.lineTo(point.x + pad * 2.6, point.y - pad * 0.8);
      ctx.lineTo(point.x + pad * 2.6, point.y + pad * 0.8);
      ctx.closePath();
      ctx.stroke();
    }
  });

  ctx.globalAlpha = 0.18 + amount * 0.24;
  ctx.strokeStyle = rgba(settings.strokeColor, 0.7);
  ctx.strokeRect(left, top, right - left, bottom - top);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawCoronaFieldLayer(settings, points) {
  if (!electricModeMatches(settings, "corona")) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const bounds = electricPointBounds(points);
  const phase = settings.motionPhase || 0;
  const amount = Math.max(settings.electricStatic, settings.electricVoltage, 35) / 140;
  const center = {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
  const count = Math.round(40 + amount * 150);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < count; i += 1) {
    const angle = smoothNoise(i * 7.13) * Math.PI * 2;
    const ring = 0.2 + smoothNoise(i * 3.21) * 0.9;
    const rx = (bounds.maxX - bounds.minX) * (0.62 + ring * 0.55) + width * 0.04;
    const ry = (bounds.maxY - bounds.minY) * (0.72 + ring * 0.72) + height * 0.04;
    const pulse = 0.72 + Math.sin(phase * Math.PI * 2 + i * 0.27) * 0.28;
    const x = center.x + Math.cos(angle) * rx * 0.5 * pulse;
    const y = center.y + Math.sin(angle) * ry * 0.5 * pulse;
    const r = 1.4 + smoothNoise(i * 11.5) * (2.8 + amount * 5.2);
    ctx.globalAlpha = 0.12 + smoothNoise(i * 5.4) * (0.28 + amount * 0.28);
    ctx.fillStyle = i % 3 ? settings.meshColor : settings.strokeColor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 0.24 + amount * 0.3;
  ctx.strokeStyle = rgba(settings.strokeColor, 0.78);
  ctx.lineWidth = Math.max(1, 0.7 + amount * 1.8);
  for (let i = 0; i < 5 + amount * 6; i += 1) {
    const t = (i + 1) / (6 + amount * 6);
    ctx.setLineDash(i % 2 ? [4, 10] : [18, 8]);
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, (bounds.maxX - bounds.minX) * (0.48 + t * 0.45), (bounds.maxY - bounds.minY) * (0.45 + t * 0.58), (smoothNoise(i * 4.4) - 0.5) * 0.32, 0, Math.PI * 2);
    ctx.stroke();
  }

  points.forEach((point, index) => {
    if (index % 3) return;
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.28 + amount * 0.34;
    ctx.strokeStyle = index % 2 ? rgba(settings.meshColor, 0.9) : rgba(settings.strokeColor, 0.9);
    drawElectricStar(ctx, point.x, point.y, 10 + amount * 24, index * 19 + phase * 8);
  });

  ctx.setLineDash([]);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}

function drawElectricLayer(settings) {
  if (settings.lettersOnly || !electricActive(settings)) return;
  const points = electricStagePoints(settings);
  drawIonTrailLayer(settings, points);
  drawBusGridLayer(settings, points);
  drawCoronaFieldLayer(settings, points);
  drawMagneticField(settings, points);
  drawCircuitTraces(settings, points);
  drawOscilloscope(settings);
  drawVoltageArcs(settings, points);
  drawStaticCharge(settings, points);
  drawShortCircuit(settings, points);
  drawCurrentFlow(settings, points);
  drawOverloadBands(settings);
  drawPolarityMarks(settings, points);
  drawElectricBrushSparks(settings);
}

function impulseValue(settings, id) {
  const mode = settings.impulseMode || "off";
  const boost = {
    field: { impulseField: 82, impulseBend: 76, impulseTicks: 34 },
    contour: { impulseField: 42, impulseTopo: 92, impulseBend: 84, impulseTicks: 48 },
    spark: { impulseSparks: 86, impulseDebris: 58, impulseRays: 52 },
    mono: { impulseBit: 96 },
    full: { impulseField: 104, impulseTopo: 78, impulseSparks: 76, impulseDebris: 72, impulseBit: 88, impulseBoot: 62, impulseJump: 58, impulseRays: 66, impulseRings: 44, impulseTicks: 70 },
  }[mode]?.[id];
  return Math.max(Number(settings[id]) || 0, Number(boost) || 0);
}

function impulseActive(settings) {
  if (settings.lettersOnly) return false;
  if ((settings.impulseMode || "off") !== "off") return true;
  return ["impulseField", "impulseBit", "impulseSparks", "impulseJump", "impulseDebris", "impulseTopo", "impulseBoot", "impulseRays", "impulseRings", "impulseTicks"].some((id) => Number(settings[id]) > 0);
}

function impulseMaskInfo() {
  const width = offscreen.width;
  const height = offscreen.height;
  if (!width || !height) return null;
  const data = offCtx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 3) {
    for (let x = 0; x < width; x += 3) {
      if (data[(y * width + x) * 4 + 3] < 18) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (minX > maxX || minY > maxY) return null;
  return {
    data,
    width,
    height,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      w: maxX - minX,
      h: maxY - minY,
    },
  };
}

function sampleImpulseAlpha(info, x, y) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (!info || ix < 0 || iy < 0 || ix >= info.width || iy >= info.height) return 0;
  return info.data[(iy * info.width + ix) * 4 + 3];
}

function impulseNormal(info, x, y, probe = 5) {
  const left = sampleImpulseAlpha(info, x - probe, y);
  const right = sampleImpulseAlpha(info, x + probe, y);
  const top = sampleImpulseAlpha(info, x, y - probe);
  const bottom = sampleImpulseAlpha(info, x, y + probe);
  let nx = left - right;
  let ny = top - bottom;
  const length = Math.hypot(nx, ny);
  if (length < 0.001) {
    const angle = smoothNoise(x * 0.03 + y * 0.047) * Math.PI * 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  }
  return { x: nx / length, y: ny / length };
}

function collectImpulseEdgePoints(info, step, limit, seed = 0) {
  const points = [];
  const probe = Math.max(3, step * 0.42);
  for (let y = step; y < info.height - step && points.length < limit; y += step) {
    for (let x = step; x < info.width - step && points.length < limit; x += step) {
      if (sampleImpulseAlpha(info, x, y) < 24) continue;
      const edge =
        sampleImpulseAlpha(info, x - probe, y) < 24 ||
        sampleImpulseAlpha(info, x + probe, y) < 24 ||
        sampleImpulseAlpha(info, x, y - probe) < 24 ||
        sampleImpulseAlpha(info, x, y + probe) < 24;
      if (!edge) continue;
      if (smoothNoise(x * 0.021 + y * 0.037 + seed) < 0.34) continue;
      points.push({ x, y, normal: impulseNormal(info, x, y, probe) });
    }
  }
  return points;
}

function drawImpulsePath(layerCtx, info, x1, x2, y, settings, seed, amount, skipInside = true) {
  const readability = (settings.impulseReadability || 0) / 100;
  const bend = impulseValue(settings, "impulseBend") / 100;
  const segments = Math.max(18, Math.round((x2 - x1) / 20));
  const breakBase = 0.04 + amount * 0.12 + (1 - readability) * 0.1;
  const amplitude = (5 + impulseValue(settings, "impulseBend") * 0.18) * (0.35 + amount * 0.8);
  let drawing = false;

  layerCtx.beginPath();
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const x = lerpValue(x1, x2, t);
    const wave = Math.sin((t * 2.8 + seed * 0.11) * Math.PI * 2);
    const noise = smoothNoise(seed * 13 + i * 3.7 + (settings.motionPhase || 0) * 9) - 0.5;
    const yy = y + wave * amplitude * 0.28 + noise * amplitude * bend;
    const inside = skipInside && sampleImpulseAlpha(info, x, yy) > 22;
    const broken = smoothNoise(seed * 17 + i * 8.3) < breakBase;
    if ((inside && readability > 0.18) || broken) {
      drawing = false;
      continue;
    }
    if (!drawing) {
      layerCtx.moveTo(x, yy);
      drawing = true;
    } else {
      layerCtx.lineTo(x, yy);
    }
  }
  layerCtx.stroke();
}

function getImpulseMapCanvas(settings, fastPreview = false) {
  if (!impulseActive(settings)) return null;
  const field = impulseValue(settings, "impulseField");
  const topo = impulseValue(settings, "impulseTopo");
  const sparks = impulseValue(settings, "impulseSparks");
  const debris = impulseValue(settings, "impulseDebris");
  const rays = impulseValue(settings, "impulseRays");
  const rings = impulseValue(settings, "impulseRings");
  const ticks = impulseValue(settings, "impulseTicks");
  if (field <= 0 && topo <= 0 && sparks <= 0 && debris <= 0 && rays <= 0 && rings <= 0 && ticks <= 0) return null;

  const phaseBucket = settings.motionActive ? Math.floor((settings.motionPhase || 0) * (fastPreview ? 6 : 14)) : 0;
  const keyValue = (value, step = 8) => (fastPreview ? Math.round(value / step) * step : Math.round(value * 10) / 10);
  const key = `impulse-map-${fastPreview}-${settings.impulseMode}-${keyValue(field)}-${keyValue(topo)}-${keyValue(sparks)}-${keyValue(debris)}-${keyValue(rays)}-${keyValue(rings)}-${keyValue(ticks)}-${keyValue(settings.impulseBend)}-${keyValue(settings.impulseReadability)}-${settings.strokeColor}-${settings.meshColor}-${settings.shadowColor}-${phaseBucket}-${offscreen.width}x${offscreen.height}`;
  if (tintCache.has(key)) return tintCache.get(key);

  const info = impulseMaskInfo();
  if (!info) return null;

  const layer = document.createElement("canvas");
  layer.width = offscreen.width;
  layer.height = offscreen.height;
  const layerCtx = layer.getContext("2d");
  const { bounds } = info;
  const densityScale = fastPreview ? 0.3 : 1;
  const readability = (settings.impulseReadability || 0) / 100;
  const pad = Math.max(38, settings.fontSize * (0.28 + field / 620));
  const x1 = Math.max(0, bounds.minX - pad * 1.45);
  const x2 = Math.min(info.width, bounds.maxX + pad * 1.45);

  layerCtx.clearRect(0, 0, layer.width, layer.height);
  layerCtx.lineCap = readability > 0.42 ? "square" : "round";
  layerCtx.lineJoin = "miter";

  if (field > 0) {
    const amount = field / 140;
    const lineCount = Math.round((5 + amount * 22) * densityScale);
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.24 + amount * 0.48);
    layerCtx.lineWidth = Math.max(1, 1 + amount * 2.2);
    for (let i = 0; i < lineCount; i += 1) {
      const t = lineCount <= 1 ? 0.5 : i / (lineCount - 1);
      const y = lerpValue(bounds.minY - pad * 0.7, bounds.maxY + pad * 0.7, t);
      drawImpulsePath(layerCtx, info, x1, x2, y, settings, i + phaseBucket * 3, amount, true);
    }
  }

  if (topo > 0) {
    const amount = topo / 120;
    const rows = Math.round((6 + amount * 24) * densityScale);
    layerCtx.strokeStyle = rgba(settings.meshColor, 0.28 + amount * 0.5);
    layerCtx.lineWidth = Math.max(1, 0.8 + amount * 1.6);
    for (let i = 0; i < rows; i += 1) {
      const t = rows <= 1 ? 0.5 : i / (rows - 1);
      const y = lerpValue(bounds.minY - pad * 0.2, bounds.maxY + pad * 0.2, t);
      let rowMin = info.width;
      let rowMax = 0;
      for (let x = Math.max(0, bounds.minX - 12); x <= Math.min(info.width - 1, bounds.maxX + 12); x += 4) {
        if (sampleImpulseAlpha(info, x, y) < 18) continue;
        rowMin = Math.min(rowMin, x);
        rowMax = Math.max(rowMax, x);
      }
      const localX1 = rowMin < rowMax ? Math.max(0, rowMin - pad * (0.38 + amount * 0.3)) : x1;
      const localX2 = rowMin < rowMax ? Math.min(info.width, rowMax + pad * (0.38 + amount * 0.3)) : x2;
      drawImpulsePath(layerCtx, info, localX1, localX2, y, settings, 100 + i * 2 + phaseBucket, amount, true);
    }
  }

  const edgePoints = sparks > 0 || debris > 0 || rays > 0 || ticks > 0
    ? collectImpulseEdgePoints(info, Math.max(8, settings.fontSize * 0.08), fastPreview ? 110 : 560, phaseBucket)
    : [];

  if (rays > 0 && edgePoints.length) {
    const amount = rays / 120;
    const count = Math.round((8 + amount * 46) * densityScale);
    layerCtx.save();
    layerCtx.globalAlpha = 0.22 + amount * 0.42;
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.78);
    layerCtx.lineWidth = Math.max(1, 0.8 + amount * 2);
    for (let i = 0; i < count; i += 1) {
      const point = edgePoints[(i * 23 + 3) % edgePoints.length];
      const normal = point.normal;
      const length = 18 + smoothNoise(i * 4.6 + phaseBucket) * (80 + rays * 0.55);
      const jitter = (smoothNoise(i * 8.4) - 0.5) * Math.PI * 0.18;
      const nx = normal.x * Math.cos(jitter) - normal.y * Math.sin(jitter);
      const ny = normal.x * Math.sin(jitter) + normal.y * Math.cos(jitter);
      layerCtx.beginPath();
      layerCtx.moveTo(point.x + nx * 4, point.y + ny * 4);
      layerCtx.lineTo(point.x + nx * length, point.y + ny * length);
      layerCtx.stroke();
    }
    layerCtx.restore();
  }

  if (rings > 0) {
    const amount = rings / 120;
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    const count = Math.round((2 + amount * 10) * densityScale);
    layerCtx.save();
    layerCtx.globalAlpha = 0.18 + amount * 0.34;
    layerCtx.strokeStyle = rgba(settings.meshColor, 0.8);
    layerCtx.lineWidth = Math.max(1, 0.9 + amount * 1.7);
    for (let i = 0; i < count; i += 1) {
      const t = (i + 1) / (count + 1);
      const rx = bounds.w * (0.28 + t * (0.58 + amount * 0.22));
      const ry = bounds.h * (0.22 + t * (0.5 + amount * 0.2));
      const offsetX = (smoothNoise(i * 4.1) - 0.5) * pad * 0.38;
      const offsetY = (smoothNoise(i * 7.2) - 0.5) * pad * 0.3;
      layerCtx.setLineDash(i % 2 ? [Math.max(5, settings.patternScale * 0.4), Math.max(3, settings.patternScale * 0.28)] : []);
      layerCtx.beginPath();
      layerCtx.ellipse(cx + offsetX, cy + offsetY, rx, ry, (smoothNoise(i * 9) - 0.5) * 0.38, 0, Math.PI * 2);
      layerCtx.stroke();
    }
    layerCtx.setLineDash([]);
    layerCtx.restore();
  }

  if (ticks > 0 && edgePoints.length) {
    const amount = ticks / 120;
    const count = Math.round((22 + amount * 180) * densityScale);
    layerCtx.save();
    layerCtx.globalAlpha = 0.24 + amount * 0.46;
    layerCtx.strokeStyle = rgba(settings.strokeColor, 0.82);
    layerCtx.lineWidth = Math.max(1, 0.7 + amount * 1.8);
    for (let i = 0; i < count; i += 1) {
      const point = edgePoints[(i * 11 + 5) % edgePoints.length];
      const normal = point.normal;
      const tangent = { x: -normal.y, y: normal.x };
      const length = 5 + smoothNoise(i * 6.5) * (12 + ticks * 0.12);
      const offset = (smoothNoise(i * 2.9) - 0.5) * 8;
      const cx = point.x + normal.x * (3 + offset);
      const cy = point.y + normal.y * (3 + offset);
      layerCtx.beginPath();
      layerCtx.moveTo(cx - tangent.x * length * 0.5, cy - tangent.y * length * 0.5);
      layerCtx.lineTo(cx + tangent.x * length * 0.5, cy + tangent.y * length * 0.5);
      layerCtx.stroke();
    }
    layerCtx.restore();
  }

  if (sparks > 0 || debris > 0) {
    if (debris > 0 && edgePoints.length) {
      const amount = debris / 120;
      const count = Math.round((28 + amount * 230) * densityScale);
      layerCtx.fillStyle = rgba(settings.strokeColor, 0.42 + amount * 0.36);
      for (let i = 0; i < count; i += 1) {
        const point = edgePoints[(i * 7) % edgePoints.length];
        const normal = point.normal;
        const tangent = { x: -normal.y, y: normal.x };
        const burst = 8 + smoothNoise(i * 8.1 + phaseBucket) * (24 + debris * 0.38);
        const drift = (smoothNoise(i * 5.7) - 0.5) * (18 + debris * 0.16);
        const x = point.x + normal.x * burst + tangent.x * drift;
        const y = point.y + normal.y * burst + tangent.y * drift;
        const w = 2 + smoothNoise(i * 2.2) * (3 + amount * 9);
        const h = Math.max(1, w * (0.18 + smoothNoise(i * 3.8) * 0.22));
        layerCtx.globalAlpha = 0.24 + smoothNoise(i * 9.3) * 0.52;
        if (i % 5 === 0) {
          layerCtx.beginPath();
          layerCtx.arc(x, y, Math.max(1.2, w * 0.42), 0, Math.PI * 2);
          layerCtx.fill();
        } else {
          layerCtx.save();
          layerCtx.translate(x, y);
          layerCtx.rotate(Math.atan2(tangent.y, tangent.x) + (smoothNoise(i) - 0.5) * 0.4);
          layerCtx.fillRect(-w * 0.5, -h * 0.5, w, h);
          layerCtx.restore();
        }
      }
      layerCtx.globalAlpha = 1;
    }

    if (sparks > 0 && edgePoints.length) {
      const amount = sparks / 120;
      const count = Math.round((2 + amount * 18) * densityScale);
      layerCtx.lineWidth = Math.max(1, 1.2 + amount * 2.2);
      for (let i = 0; i < count; i += 1) {
        const point = edgePoints[(i * 19 + 7) % edgePoints.length];
        const normal = point.normal;
        const x = point.x + normal.x * (18 + smoothNoise(i * 3.4) * 54 * amount);
        const y = point.y + normal.y * (14 + smoothNoise(i * 6.4) * 44 * amount);
        layerCtx.globalAlpha = 0.38 + smoothNoise(i * 5.2) * 0.46;
        layerCtx.strokeStyle = i % 2 ? rgba(settings.meshColor, 0.86) : rgba(settings.strokeColor, 0.9);
        drawElectricStar(layerCtx, x, y, 8 + amount * 28 + smoothNoise(i * 9.1) * 12, i * 13 + phaseBucket);
      }
      layerCtx.globalAlpha = 1;
    }
  }

  tintCache.set(key, layer);
  return layer;
}

function drawImpulseImage(image, settings, layer = {}) {
  const liveMotion = state.motion.playing && !isExporting;
  if (liveMotion && settings.motionQuality !== "full" && threeWarpEnabled(settings)) {
    drawWarpedImage(image, settings, layer);
    return;
  }
  drawWordImage(image, settings, layer);
}

function impulseBootGate(settings) {
  const amount = impulseValue(settings, "impulseBoot") / 120;
  if (amount <= 0) return 0;
  if (!settings.motionActive) return 0.45 + amount * 0.4;
  const duration = Math.max(1, settings.motionDuration || 4);
  const local = ((settings.motionTime || 0) % duration + duration) % duration;
  if (local > 1) return 0;
  return (1 - local) * (0.35 + amount * 0.65);
}

function drawImpulseBootOverlay(settings) {
  if (settings.lettersOnly) return;
  const gate = impulseBootGate(settings);
  if (gate <= 0.01) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const lines = splitMicroText(settings.microText).slice(0, 6);
  const left = width * 0.07;
  const bottom = height * 0.86;

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = gate;
  ctx.fillStyle = rgba(settings.strokeColor, 0.84);
  ctx.strokeStyle = rgba(settings.strokeColor, 0.58);
  ctx.lineWidth = 1;
  ctx.font = `${Math.max(10, settings.fontSize * 0.075)}px "Courier New", monospace`;
  ctx.textBaseline = "top";
  lines.forEach((line, index) => {
    const label = `[${String(index + 1).padStart(2, "0")}] ${line}`.slice(0, 54);
    ctx.fillText(label, left, bottom - (lines.length - index) * Math.max(12, settings.fontSize * 0.1));
  });

  const pulse = settings.motionActive ? Math.max(0, 1 - ((settings.motionTime || 0) % 1)) : 0.72;
  const barY = bottom + 14;
  ctx.globalAlpha = gate * 0.74;
  ctx.strokeRect(left, barY, width * 0.34, 8);
  ctx.fillRect(left, barY, width * 0.34 * pulse, 8);
  ctx.fillText("IMPULSE_BOOT / SIGNAL_LOCK / ONE_SECOND_FLASH", left, barY + 17);
  ctx.restore();
}

function applyImpulseBitFilter(settings) {
  const bit = impulseValue(settings, "impulseBit");
  if (bit <= 0) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const temp = ensureFilterCanvas(width, height);
  const tempCtx = temp.getContext("2d", { willReadFrequently: true });
  tempCtx.clearRect(0, 0, width, height);
  tempCtx.drawImage(canvas, 0, 0, width, height);

  const liveMotion = state.motion.playing && !isExporting;
  const fastPreview = liveMotion && settings.motionQuality !== "full";
  const amount = bit / 120;
  if (fastPreview) {
    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.filter = `grayscale(1) contrast(${180 + amount * 620}%)`;
    ctx.drawImage(temp, 0, 0, width, height);
    ctx.restore();
    return;
  }

  const imageData = tempCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const dark = hexToRgb(settings.backgroundColor || "#000000");
  let light = hexToRgb(settings.strokeColor || settings.fillColor || "#ffffff");
  const lightLum = light.r * 0.299 + light.g * 0.587 + light.b * 0.114;
  const darkLum = dark.r * 0.299 + dark.g * 0.587 + dark.b * 0.114;
  if (Math.abs(lightLum - darkLum) < 70) light = { r: 255, g: 255, b: 255 };
  const readability = (settings.impulseReadability || 0) / 100;
  const cutoff = 92 + amount * 74 - readability * 24;
  const phase = settings.motionPhase || 0;

  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (settings.transparent && alpha < 8) continue;
    const pixel = i / 4;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    const grain = smoothNoise(x * 0.071 + y * 0.043 + phase * 19);
    const scan = Math.sin((y * 0.32 + phase * 9) * Math.PI * 2) * (1 - readability) * 24;
    const threshold = cutoff + (grain - 0.5) * (1 - readability) * 82 + scan;
    const isLight = lum > threshold || (amount > 0.55 && grain > 0.992 - amount * 0.006 && lum > darkLum + 12);
    const tone = isLight ? light : dark;
    data[i] = tone.r;
    data[i + 1] = tone.g;
    data[i + 2] = tone.b;
    data[i + 3] = settings.transparent && alpha < 18 ? alpha : 255;
  }
  tempCtx.putImageData(imageData, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(temp, 0, 0, width, height);
}

function glyphHandleUV(id, edgeInfo) {
  const box = edgeInfo?.box || { minX: 0, maxX: 1, minY: 0, maxY: 1 };
  const width = edgeInfo?.width || 1;
  const height = edgeInfo?.height || 1;
  const centerU = ((box.minX + box.maxX) / 2) / width;
  const centerV = ((box.minY + box.maxY) / 2) / height;
  const centerRow = Math.min(height - 1, Math.max(0, Math.round(centerV * (height - 1))));
  const centerCol = Math.min(width - 1, Math.max(0, Math.round(centerU * (width - 1))));

  if (id === "left") return { u: (edgeInfo?.left?.[centerRow] ?? box.minX) / width, v: centerV };
  if (id === "right") return { u: (edgeInfo?.right?.[centerRow] ?? box.maxX) / width, v: centerV };
  if (id === "top") return { u: centerU, v: (edgeInfo?.top?.[centerCol] ?? box.minY) / height };
  if (id === "bottom") return { u: centerU, v: (edgeInfo?.bottom?.[centerCol] ?? box.maxY) / height };
  if (id === "inner") return { u: centerU + 0.08, v: centerV + 0.06 };
  return { u: centerU, v: centerV };
}

function selectedGlyphStagePoints(settings) {
  if (!letterBounds[state.selectedLetter]) return [];
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  const bounds = letterBounds[state.selectedLetter];
  const edit = getSelectedLetterEdit();
  return glyphPointIds.map((id) => {
    const { u, v } = glyphHandleUV(id, bounds.edges);
    const base = mapGlyphPoint(u, v, bounds, edit, state.selectedLetter, bounds.edges, settings);
    return {
      id,
      point: mapPoint(base.x / offscreen.width, base.y / offscreen.height, quad, settings, { jitter: 0.1 }),
    };
  });
}

function drawGlyphPointEditor(settings) {
  if (!settings.showGlyphPoints || !letterBounds[state.selectedLetter]) return;
  const points = selectedGlyphStagePoints(settings);
  ctx.save();
  ctx.globalAlpha = 0.88;
  ctx.strokeStyle = rgba(settings.strokeColor, 0.72);
  ctx.fillStyle = rgba(settings.meshColor, 0.18);
  ctx.lineWidth = 1.3;
  const byId = Object.fromEntries(points.map((item) => [item.id, item.point]));
  if (byId.left && byId.top && byId.right && byId.bottom) {
    ctx.beginPath();
    ctx.moveTo(byId.left.x, byId.left.y);
    [byId.top, byId.right, byId.bottom].forEach((point) => ctx.lineTo(point.x, point.y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  points.forEach(({ id, point }) => {
    const active = id === state.selectedPoint;
    ctx.globalAlpha = active ? 1 : 0.82;
    ctx.fillStyle = active ? "#ff2aa8" : "#65f0a1";
    ctx.strokeStyle = "#10110f";
    ctx.lineWidth = active ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.arc(point.x, point.y, active ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#10110f";
    ctx.font = "9px Arial Black, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(id.toUpperCase(), point.x, point.y);
  });
  ctx.restore();
}

function nearestCellAtPoint(x, y, settings) {
  let nearest = null;
  let nearestDistance = Infinity;

  for (let row = 0; row < CELL_ROWS; row += 1) {
    for (let col = 0; col < CELL_COLS; col += 1) {
      const center = cellCenterPoint(col, row, settings);
      const distance = Math.hypot(center.x - x, center.y - y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = { col, row, distance };
      }
    }
  }

  return nearest;
}

function nearestGlyphPointAt(x, y, settings) {
  const points = selectedGlyphStagePoints(settings);
  return points.reduce(
    (nearest, item) => {
      const distance = Math.hypot(item.point.x - x, item.point.y - y);
      return distance < nearest.distance ? { id: item.id, distance } : nearest;
    },
    { id: state.selectedPoint, distance: Infinity },
  );
}

function letterStagePoint(index, settings) {
  const bounds = letterBounds[index];
  if (!bounds) return null;
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  return mapPoint(
    (bounds.x + bounds.w * 0.5) / offscreen.width,
    (bounds.y + bounds.h * 0.5) / offscreen.height,
    quad,
    settings,
    { jitter: 0.08 },
  );
}

function nearestLetterAtPoint(x, y, settings) {
  return letterBounds.reduce(
    (nearest, bounds, index) => {
      if (!bounds) return nearest;
      const point = letterStagePoint(index, settings);
      if (!point) return nearest;
      const distance = Math.hypot(point.x - x, point.y - y);
      return distance < nearest.distance ? { index, distance, point } : nearest;
    },
    { index: state.selectedLetter, distance: Infinity, point: null },
  );
}

function drawLetterEditor(settings) {
  if (!settings.showLetters) return;
  ctx.save();
  ctx.font = "10px Arial Black, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  textLetters().forEach((letter, index) => {
    const point = letterStagePoint(index, settings);
    if (!point) return;
    const selected = index === state.selectedLetter;
    const edited = Boolean(state.letterEdits[index]);
    ctx.globalAlpha = selected ? 1 : 0.78;
    ctx.fillStyle = selected ? "#ff2aa8" : edited ? "#65f0a1" : "rgba(239,237,228,0.82)";
    ctx.strokeStyle = "#10110f";
    ctx.lineWidth = selected ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.arc(point.x, point.y, selected ? 12 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#10110f";
    ctx.fillText(letter === " " ? "sp" : letter, point.x, point.y + 0.5);
  });
  ctx.restore();
}

function drawHandlePositions(settings) {
  const quad = baseQuad(canvas.clientWidth, canvas.clientHeight, settings);
  document.querySelectorAll(".handle").forEach((handle, index) => {
    handle.style.left = `${quad[index].x}px`;
    handle.style.top = `${quad[index].y}px`;
  });
}

function drawKeyframeTransitionOverlay(settings) {
  if (!settings.transitionActive) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const t = clamp01(settings.transitionT || 0);
  const pulse = clamp01(settings.transitionPulse || 0);
  const mode = settings.transitionMode || "blend";
  const color = mixHex(settings.strokeColor || "#f2f2ec", settings.meshColor || "#ffffff", t);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "square";
  ctx.lineJoin = "miter";

  if (mode === "wipe") {
    const x = Math.round(width * t);
    ctx.globalAlpha = 0.24 + pulse * 0.42;
    ctx.fillRect(x - 2, height * 0.06, Math.max(2, 3 + pulse * 8), height * 0.88);
    ctx.globalAlpha = 0.18 + pulse * 0.32;
    for (let i = -4; i <= 4; i += 1) {
      const xx = x + i * (10 + pulse * 12);
      drawBrokenLine(ctx, xx, height * 0.14, xx + pulse * 42, height * 0.86, 8, 28 * pulse);
    }
  } else if (mode === "pulse") {
    const cx = width * 0.5;
    const cy = height * 0.5;
    ctx.globalAlpha = 0.18 + pulse * 0.38;
    ctx.lineWidth = Math.max(1, 1 + pulse * 4);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, (70 + i * 58) * (0.45 + pulse), 0, Math.PI * 2);
      ctx.stroke();
    }
    drawRetroStar(ctx, cx, cy, 58 + pulse * 80, color, 60 + Math.round(t * 100), 0.3 + pulse * 0.5);
  } else if (mode === "glitch" || mode === "strobe") {
    const blocks = mode === "strobe" ? 10 : 16;
    for (let i = 0; i < blocks; i += 1) {
      const seed = 220 + i * 17 + Math.round(t * 80);
      const x = Math.round(width * smoothNoise(seed));
      const y = Math.round(height * smoothNoise(seed + 9));
      const w = Math.round((20 + smoothNoise(seed + 3) * 130) * (0.25 + pulse));
      const h = Math.max(1, Math.round(2 + smoothNoise(seed + 6) * 12 * pulse));
      ctx.globalAlpha = mode === "strobe" ? 0.18 + pulse * 0.35 : 0.1 + pulse * 0.28;
      ctx.fillRect(x, y, w, h);
    }
  } else if (mode === "cascade") {
    const rows = 7;
    ctx.lineWidth = 1;
    for (let row = 0; row < rows; row += 1) {
      const local = clamp01(t + (row - rows / 2) * 0.035);
      const y = height * (0.18 + row * 0.1);
      const x = width * local;
      ctx.globalAlpha = 0.16 + pulse * 0.28;
      drawSteppedTrace(ctx, width * 0.12, y, x, y + (row % 2 ? 18 : -18) * pulse, 10 + row, 24 * pulse, row * 33 + Math.round(t * 40));
    }
  }
  ctx.restore();
}

function render() {
  const settings = activeSettings();
  applyAutoPreviewBudget(settings);
  const renderStart = performance.now();
  const liveMotion = state.motion.playing && !isExporting;
  const liveFast = liveMotion && settings.motionQuality !== "full";
  if (!state.motion.playing) {
    syncLetterStrip();
    updateOutputs();
  }
  renderBaseText(settings);
  drawBackground(settings);
  drawPhotoLayer(settings);
  drawCameraVideoLayer(settings);

  const textLayer = getMorphedTextLayer(settings);
  const impulseLayer = getImpulseMapCanvas(settings, liveFast);
  const textLayerAlpha = layerOpacity(settings, "Text");
  const impulseLayerAlpha = layerOpacity(settings, "Impulse");
  const electricLayerAlpha = layerOpacity(settings, "Electric");
  const graphicsLayerAlpha = layerOpacity(settings, "Graphics");
  const audioLayerAlpha = layerOpacity(settings, "Audio");
  const showText = settings.textVisible !== false && layerVisible(settings, "Text");
  const electricSettings = {
    ...settings,
    electricVoltage: settings.electricVoltage * electricLayerAlpha,
    electricCurrent: settings.electricCurrent * electricLayerAlpha,
    electricStatic: settings.electricStatic * electricLayerAlpha,
    electricArcs: settings.electricArcs * electricLayerAlpha,
    electricTraces: settings.electricTraces * electricLayerAlpha,
    electricNeon: settings.electricNeon * electricLayerAlpha,
    electricOverload: settings.electricOverload * electricLayerAlpha,
  };
  const graphicSettings = {
    ...settings,
    graphicAlphaMultiplier: (settings.graphicAlphaMultiplier ?? 1) * graphicsLayerAlpha,
  };
  const audioSettings = {
    ...settings,
    audioModeAmount: settings.audioModeAmount * audioLayerAlpha,
    audioMeterOverlaySize: settings.audioMeterOverlaySize * (0.62 + audioLayerAlpha * 0.38),
    audioBrushAmount: settings.audioBrushAmount * audioLayerAlpha,
    audioOutlineAmount: settings.audioOutlineAmount * audioLayerAlpha,
    readableBlastAudio: settings.readableBlastAudio * audioLayerAlpha,
  };
  // Keep ghost / mesh layers in Full quality motion so the decorative effects
  // don't visibly "drop" the moment Play is pressed. In Fast/Balanced we
  // still skip them to keep the preview responsive.
  const skipDeco = liveFast;
  const ghost = skipDeco ? null : getTintedCanvas(settings.shadowColor, 1);
  const meshLayer = skipDeco ? null : getTintedCanvas(settings.meshColor, 1);
  const exportEchoCap = animationExportQuality === "draft" ? 1 : animationExportQuality === "balanced" ? 3 : animationExportQuality === "high" ? 5 : 8;
  const echoCap = isExporting ? exportEchoCap : liveMotion ? (settings.motionQuality === "full" ? 2 : 1) : 8;
  const echoCount = Math.min(echoCap, Math.max(0, Math.round(settings.motionEcho)));

  if (showText && !settings.lettersOnly && settings.motionActive && echoCount > 0 && !isExporting) {
    for (let i = echoCount; i >= 1; i -= 1) {
      const delay = (settings.motionDuration / 28) * i;
      const echoSettings = activeSettings(settings.motionTime - delay);
      const fade = (echoCount - i + 1) / (echoCount + 1);
      ctx.save();
      ctx.filter = !liveFast && settings.motionBlur ? `blur(${settings.motionBlur * (i / echoCount) * 0.28}px)` : "none";
      drawWarpedImage(textLayer, echoSettings, {
        x: -i * settings.motionDrift * 0.035,
        y: i * 1.6,
        depth: -i * 0.12,
        phase: -i * 0.03,
        alpha: 0.11 * fade * textLayerAlpha,
        jitter: 0.55,
        blend: "multiply",
      });
      ctx.restore();
    }
  }

  if (showText && !settings.lettersOnly && settings.showGhost && ghost && !liveFast) {
    drawWarpedImage(ghost, settings, {
      x: -settings.depth * 0.55,
      y: settings.depth * 0.22,
      depth: -1.2,
      depthY: 0.6,
      phase: 0.12,
      alpha: 0.58 * textLayerAlpha,
      jitter: 0.42,
      trail: -0.1,
      blend: "multiply",
    });
  }

  if (showText && !settings.lettersOnly && settings.showTrail && settings.trail > 1 && meshLayer && !liveFast) {
    const trailPasses = 3;
    for (let i = trailPasses; i >= 1; i -= 1) {
      drawWarpedImage(meshLayer, settings, {
        x: i * settings.trail * 0.17,
        y: -i * 7,
        depth: i * 0.26,
        phase: i * 0.08,
        alpha: (0.16 / i) * textLayerAlpha,
        jitter: 0.9,
        trail: i * 0.17,
        blend: "screen",
      });
    }
  }

  if (showText && settings.glow > 0 && !liveFast) {
    ctx.save();
    ctx.filter = `blur(${settings.glow * 0.12}px)`;
    drawWordImage(textLayer, settings, {
      alpha: Math.min(0.5, settings.glow / 120) * textLayerAlpha,
      jitter: 0.6,
      trail: 0.08,
      blend: "screen",
    });
    ctx.restore();
  }

  const drawImpulseGroup = () => {
    if (!impulseLayer || !layerVisible(settings, "Impulse")) return;
    drawImpulseImage(impulseLayer, settings, {
      alpha: Math.min(1, 0.48 + impulseValue(settings, "impulseField") / 290 + impulseValue(settings, "impulseTopo") / 360 + impulseValue(settings, "impulseRays") / 420) * impulseLayerAlpha,
      blend: "screen",
      jitter: liveFast ? 0.18 : 0.48,
      trail: liveFast ? 0 : 0.03,
    });
  };
  const drawTextGroup = () => {
    if (!showText) return;
    if (settings.blockMode && blockHasHighlights) {
      drawWarpedImage(blockHighlightsCanvas, settings, {
        alpha: textLayerAlpha,
        jitter: liveFast ? 0.2 : 0.5,
        trail: 0,
        blend: "source-over",
      });
    }
    drawWordImage(textLayer, settings, { alpha: (settings.motionOpacity || 1) * textLayerAlpha, jitter: liveFast ? 0.35 : 1 });
  };
  const drawElectricGroup = () => {
    if (!layerVisible(settings, "Electric") || liveFast) return;
    if (showText) drawElectricGlow(electricSettings);
    drawElectricLayer(electricSettings);
  };
  const drawGraphicGroup = () => {
    if (!layerVisible(settings, "Graphics")) return;
    drawMorphedGraphicLayer(graphicSettings);
  };
  const stackOrders = {
    classic: ["impulse", "text", "electric", "graphics"],
    "graphics-top": ["impulse", "electric", "text", "graphics"],
    "impulse-front": ["text", "electric", "graphics", "impulse"],
    "electric-front": ["impulse", "graphics", "text", "electric"],
    "text-top": ["impulse", "electric", "graphics", "text"],
    "photo-clean": ["graphics", "impulse", "electric", "text"],
  };
  const drawByLayer = {
    impulse: drawImpulseGroup,
    text: drawTextGroup,
    electric: drawElectricGroup,
    graphics: drawGraphicGroup,
  };
  (stackOrders[settings.effectStackMode] || stackOrders.classic).forEach((name) => drawByLayer[name]?.());
  if (layerVisible(settings, "Audio")) drawAudioReactorOverlay(audioSettings);
  drawKeyframeTransitionOverlay(settings);
  if (layerVisible(settings, "Impulse")) drawImpulseBootOverlay(settings);
  if (settings.effectPost !== false) {
    applyPostFilters(settings);
    applyImpulseBitFilter(settings);
  }
  if (showText && settings.readableBlast) {
    drawWordImage(getReadableTopTextCanvas(settings), settings, {
      alpha: (settings.motionOpacity || 1) * textLayerAlpha,
      jitter: liveFast ? 0.12 : 0.22,
      trail: 0,
      blend: "source-over",
    });
  }

  if (!settings.lettersOnly && settings.showMesh && !liveFast) {
    drawMesh(settings, {
      x: settings.trail * 0.18,
      y: -settings.depth * 0.08,
      phase: 0.22,
      trail: 0.05,
    });
  }

  if (!settings.lettersOnly && settings.showMeshEdit && !liveMotion) {
    drawCellEditor(settings);
  }
  if (!settings.lettersOnly && !liveMotion) {
    drawLetterEditor(settings);
    drawBrushPinOverlay(settings);
    drawGlyphPointEditor(settings);
  }

  if (!liveMotion) drawHandlePositions(settings);
  const now = performance.now();
  if (!liveMotion || now - lastMotionUiUpdate > 220) {
    lastMotionUiUpdate = now;
    updateMotionTrack(settings);
    const motionLabel = state.motion.playing ? ` · ${settings.motionTime.toFixed(1)}s` : "";
    setStatus(`${Math.round(baseMetrics.width)} x ${Math.round(baseMetrics.height)} px${motionLabel}`);
  }
  lastRenderCost = performance.now() - renderStart;
  updatePerformanceReadout(lastRenderCost, settings);
}

function setRange(id, value) {
  // Locked controls are immune to programmatic changes (Randomize, applyPreset,
  // generate-from-text, etc.) while still being draggable by the user.
  if (typeof lockedControls !== "undefined" && lockedControls.has(id)) return;
  controls[id].value = value;
}

function setRangeSoft(id, value) {
  if (!controls[id]) return;
  setRange(id, value);
}

function setValueSoft(id, value) {
  if (!controls[id]) return;
  controls[id].value = value;
}

function setToggleSoft(id, value) {
  if (!controls[id]) return;
  controls[id].checked = Boolean(value);
}

function syncWorkflowModeButtons(mode = activeWorkflowMode) {
  document.querySelectorAll("[data-workflow-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.workflowMode === mode);
  });
}

function finishWorkflowMode(mode, label, tab = "shape") {
  activeWorkflowMode = mode;
  syncWorkflowModeButtons(mode);
  syncToggleButtons();
  syncMotionButtons();
  syncLetterStrip(true);
  syncLetterControls();
  updateOutputs();
  tintCache.clear();
  graphicLayerCache.clear();
  setRightPanelTab(tab);
  queueRender();
  setStatus(`mode: ${label}`);
  scheduleUndoCapture();
  scheduleAutoSave();
}

function syncPhotoPresetButtons(activeName = "") {
  document.querySelectorAll("[data-photo-preset]").forEach((button) => {
    button.classList.toggle("active", button.dataset.photoPreset === activeName);
  });
}

function setPhotoRangeValues(values = {}) {
  Object.entries(values).forEach(([id, value]) => {
    if (controls[id]) setRangeSoft(id, value);
  });
}

function resetPhotoControlsForPreset() {
  photoRangeIds.forEach((id) => {
    if (controls[id]) setRangeSoft(id, controls[id].defaultValue || controls[id].value || 0);
  });
  [
    ["photoFit", "cover"],
    ["photoBlend", "source-over"],
    ["photoPalette", "natural"],
    ["photoMaskShape", "none"],
    ["photoKeyMode", "off"],
    ["photoWarpMode", "wave"],
  ].forEach(([id, value]) => {
    if (controls[id]) controls[id].value = value;
  });
}

function applyPhotoPreset(name) {
  const presets = {
    mono: {
      photo: { photoOpacity: 100, photoBrightness: 112, photoContrast: 188, photoSaturate: 0, photoHue: 0, photoThreshold: 84, photoDither: 64, photoPosterize: 80, photoPixelate: 2, photoWarp: 18, photoGrain: 24, photoGlitch: 12, photoScanlines: 42, photoHalftone: 0, photoInvert: 0 },
      style: { filterMode: "threshold", textureMode: "toner", graphicMode: "retro-bands", impulseMode: "field", electricMode: "static", photoPalette: "mono", photoWarpMode: "charge" },
      ranges: { filterAmount: 92, filterContrast: 176, textureAmount: 58, graphicDensity: 72, graphicLength: 138, impulseField: 82, impulseTicks: 74, electricStatic: 56 },
      colors: ["#ffffff", "#000000", "#ffffff", "#000000", "#ffffff"],
    },
    xerox: {
      photo: { photoOpacity: 100, photoBrightness: 130, photoContrast: 218, photoSaturate: 0, photoThreshold: 70, photoDither: 86, photoPosterize: 92, photoPixelate: 1, photoSharpen: 38, photoGrain: 40, photoGlitch: 24, photoScanlines: 18, photoHalftone: 28, photoInvert: 0 },
      style: { filterMode: "xerox", textureMode: "photocopy", graphicMode: "retro-dust", impulseMode: "mono", electricMode: "off", photoPalette: "mono" },
      ranges: { filterAmount: 118, filterContrast: 210, textureAmount: 104, graphicDensity: 54, graphicSpread: 92, impulseBit: 78 },
      colors: ["#f4f2e8", "#0a0a0a", "#ffffff", "#050505", "#f4f2e8"],
    },
    blueprint: {
      photo: { photoOpacity: 96, photoBrightness: 118, photoContrast: 180, photoSaturate: 44, photoThreshold: 62, photoDither: 54, photoPosterize: 72, photoPixelate: 2, photoEdge: 36, photoVignette: 18, photoGlitch: 10, photoScanlines: 36, photoHalftone: 0, photoInvert: 0 },
      style: { filterMode: "threshold", textureMode: "pcb", graphicMode: "retro-terminal", impulseMode: "contour", electricMode: "busgrid", photoPalette: "blueprint" },
      ranges: { filterAmount: 82, filterContrast: 164, textureAmount: 92, lineWork: 92, overlayDensity: 42, graphicDensity: 64, electricTraces: 112, impulseTopo: 82 },
      colors: ["#ffffff", "#0d3274", "#ffffff", "#5f86e8", "#ffffff"],
    },
    thermal: {
      photo: { photoOpacity: 94, photoBrightness: 112, photoContrast: 148, photoSaturate: 190, photoHue: -12, photoThreshold: 0, photoDither: 42, photoPosterize: 64, photoPixelate: 3, photoSolarize: 18, photoWarp: 14, photoGlitch: 18, photoScanlines: 32, photoHalftone: 0, photoInvert: 0 },
      style: { filterMode: "thermal", textureMode: "thermal", graphicMode: "retro-comet", impulseMode: "spark", electricMode: "corona", photoPalette: "thermal", photoWarpMode: "ripple" },
      ranges: { filterAmount: 116, filterBlur: 2, filterContrast: 136, textureAmount: 82, graphicDensity: 58, impulseSparks: 94, electricStatic: 86, electricNeon: 52 },
      colors: ["#d7ff31", "#ff2aa8", "#36f7ff", "#101010", "#ffffff"],
    },
    halftone: {
      photo: { photoOpacity: 100, photoBrightness: 104, photoContrast: 156, photoSaturate: 82, photoThreshold: 28, photoDither: 28, photoPosterize: 66, photoPixelate: 1, photoSharpen: 22, photoGrain: 16, photoGlitch: 0, photoScanlines: 0, photoHalftone: 92, photoInvert: 0 },
      style: { filterMode: "none", textureMode: "halftone", graphicMode: "retro-dust", impulseMode: "off", electricMode: "off" },
      ranges: { textureAmount: 92, patternScale: 18, graphicDensity: 28, graphicNodeSize: 4, overlayDensity: 18 },
      colors: ["#101010", "#efede4", "#101010", "#efede4", "#101010"],
    },
    glitch: {
      photo: { photoOpacity: 100, photoBrightness: 112, photoContrast: 184, photoSaturate: 120, photoThreshold: 34, photoDither: 40, photoPosterize: 44, photoPixelate: 4, photoWarp: 54, photoChannelShift: 48, photoGlitch: 82, photoScanlines: 72, photoHalftone: 0, photoInvert: 0 },
      style: { filterMode: "chromatic", textureMode: "barcode", graphicMode: "retro-signal", impulseMode: "full", electricMode: "overload", photoWarpMode: "shred" },
      ranges: { filterAmount: 112, filterFeedback: 58, filterContrast: 172, textureAmount: 74, graphicDensity: 86, graphicDash: 78, impulseDebris: 96, impulseRays: 80, electricOverload: 86 },
      colors: ["#ffffff", "#ff2aa8", "#35f7ff", "#050505", "#ffffff"],
    },
    pcb: {
      photo: { photoOpacity: 92, photoBrightness: 96, photoContrast: 170, photoSaturate: 62, photoThreshold: 58, photoDither: 52, photoPosterize: 78, photoPixelate: 3, photoEdge: 44, photoGlitch: 18, photoScanlines: 22, photoHalftone: 22, photoInvert: 0 },
      style: { filterMode: "threshold", textureMode: "pcb", graphicMode: "retro-terminal", impulseMode: "field", electricMode: "pcb", photoPalette: "acid" },
      ranges: { filterAmount: 84, textureAmount: 116, patternScale: 12, lineWork: 104, graphicDensity: 72, electricTraces: 124, electricCurrent: 88, impulseTicks: 86 },
      colors: ["#b7ff34", "#063b1f", "#d7ff31", "#062517", "#d7ff31"],
    },
    soft: {
      photo: { photoOpacity: 78, photoBrightness: 106, photoContrast: 128, photoSaturate: 116, photoThreshold: 0, photoDither: 12, photoPosterize: 24, photoPixelate: 1, photoBlur: 4, photoVignette: 24, photoGlitch: 0, photoScanlines: 12, photoHalftone: 0, photoInvert: 0 },
      style: { filterMode: "bloom", textureMode: "toner", graphicMode: "retro-bursts", impulseMode: "spark", electricMode: "neon" },
      ranges: { filterAmount: 52, filterBlur: 8, filterContrast: 118, textureAmount: 22, graphicDensity: 32, impulseSparks: 38, electricNeon: 42 },
      colors: ["#efede4", "#5f86e8", "#ff2aa8", "#111111", "#efede4"],
    },
    duotone: {
      photo: { photoOpacity: 100, photoBrightness: 108, photoContrast: 162, photoSaturate: 42, photoDuotone: 100, photoPosterize: 46, photoSharpen: 18, photoVignette: 32, photoGrain: 18, photoHalftone: 18 },
      style: { filterMode: "none", textureMode: "toner", graphicMode: "retro-bands", impulseMode: "contour", electricMode: "static", photoPalette: "duotone", photoBlend: "source-over" },
      ranges: { textureAmount: 36, graphicDensity: 38, graphicLength: 118, impulseTopo: 46, electricStatic: 34 },
      colors: ["#f6f0d8", "#14100f", "#5f86e8", "#0b0b0a", "#ff2aa8"],
    },
    noir: {
      photo: { photoOpacity: 100, photoBrightness: 118, photoContrast: 232, photoSaturate: 0, photoThreshold: 58, photoDither: 44, photoKeyCut: 26, photoSharpen: 54, photoEdge: 22, photoGrain: 34, photoVignette: 58 },
      style: { filterMode: "threshold", textureMode: "photocopy", graphicMode: "retro-dust", impulseMode: "mono", electricMode: "off", photoPalette: "mono", photoKeyMode: "white" },
      ranges: { filterAmount: 104, filterContrast: 220, textureAmount: 88, graphicDensity: 42, impulseBit: 64 },
      colors: ["#ffffff", "#000000", "#ffffff", "#000000", "#ffffff"],
    },
    charge: {
      photo: { photoOpacity: 96, photoBrightness: 112, photoContrast: 176, photoSaturate: 112, photoHue: -18, photoWarp: 78, photoChannelShift: 58, photoGlitch: 44, photoScanlines: 36, photoSolarize: 24, photoVignette: 20 },
      style: { filterMode: "chromatic", textureMode: "barcode", graphicMode: "retro-signal", impulseMode: "full", electricMode: "overload", photoWarpMode: "charge", photoBlend: "screen" },
      ranges: { filterAmount: 108, filterFeedback: 42, graphicDensity: 92, graphicDash: 82, impulseDebris: 74, impulseRays: 86, electricOverload: 92 },
      colors: ["#ffffff", "#050505", "#36f7ff", "#050505", "#ff2aa8"],
    },
    print: {
      photo: { photoOpacity: 100, photoBrightness: 104, photoContrast: 146, photoSaturate: 76, photoPosterize: 52, photoDither: 30, photoGrain: 76, photoHalftone: 58, photoScanlines: 18, photoMaskRound: 12, photoMaskFeather: 6 },
      style: { filterMode: "none", textureMode: "halftone", graphicMode: "retro-dust", impulseMode: "off", electricMode: "static", photoPalette: "natural", photoMaskShape: "rounded" },
      ranges: { textureAmount: 64, patternScale: 22, graphicDensity: 46, electricStatic: 22 },
      colors: ["#121212", "#efede4", "#121212", "#efede4", "#121212"],
    },
    cutout: {
      photo: { photoOpacity: 100, photoBrightness: 122, photoContrast: 192, photoSaturate: 22, photoThreshold: 46, photoKeyCut: 62, photoMaskRound: 74, photoMaskFeather: 18, photoSharpen: 30, photoEdge: 46, photoVignette: 34 },
      style: { filterMode: "threshold", textureMode: "toner", graphicMode: "off", impulseMode: "off", electricMode: "off", photoPalette: "mono", photoMaskShape: "circle", photoKeyMode: "white" },
      ranges: { filterAmount: 78, filterContrast: 188, textureAmount: 52 },
      colors: ["#ffffff", "#000000", "#ffffff", "#000000", "#ffffff"],
    },
    acid: {
      photo: { photoOpacity: 96, photoBrightness: 110, photoContrast: 174, photoSaturate: 210, photoHue: 42, photoSolarize: 72, photoDuotone: 68, photoWarp: 42, photoChannelShift: 24, photoGrain: 22, photoScanlines: 30 },
      style: { filterMode: "thermal", textureMode: "thermal", graphicMode: "retro-comet", impulseMode: "spark", electricMode: "corona", photoPalette: "acid", photoWarpMode: "ripple", photoBlend: "lighten" },
      ranges: { filterAmount: 118, filterBlur: 1, textureAmount: 86, graphicDensity: 68, impulseSparks: 86, electricNeon: 58 },
      colors: ["#d7ff31", "#101010", "#36f7ff", "#050505", "#ff2aa8"],
    },
  };
  const preset = presets[name];
  if (!preset) return;
  controls.photoModeToggle.checked = true;
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  resetPhotoControlsForPreset();
  Object.entries(preset.style).forEach(([id, value]) => {
    if (controls[id]) controls[id].value = value;
  });
  setPhotoRangeValues(preset.photo);
  setPhotoRangeValues(preset.ranges);
  const [fill, shadow, mesh, background, stroke] = preset.colors;
  controls.fillColor.value = fill;
  controls.shadowColor.value = shadow;
  controls.meshColor.value = mesh;
  controls.backgroundColor.value = background;
  controls.strokeColor.value = stroke;
  clearPhotoLayerCache();
  syncPhotoPresetButtons(name);
  syncToggleButtons();
  updateOutputs();
  setStatus(`photo preset: ${name}`);
  queueRender();
}

function clearPhoto() {
  if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
  photoObjectUrl = "";
  photoImage = null;
  state.photo = structuredClone(defaultState.photo);
  if (controls.photoUpload) controls.photoUpload.value = "";
  if (controls.photoModeToggle) controls.photoModeToggle.checked = false;
  clearPhotoLayerCache();
  updatePhotoStatus();
  syncPhotoPresetButtons("");
  setStatus("photo cleared");
  queueRender();
}

function applyPhotoOnlyMode() {
  controls.photoModeToggle.checked = true;
  controls.textVisibleToggle.checked = false;
  controls.lettersOnlyToggle.checked = true;
  controls.transparentToggle.checked = true;
  if (controls.stageGridToggle) controls.stageGridToggle.checked = false;
  if (controls.stageShardsToggle) controls.stageShardsToggle.checked = false;
  controls.layoutMode.value = "free";
  controls.graphicMode.value = "off";
  controls.graphicDrawToggle.checked = false;
  controls.impulseMode.value = "off";
  controls.electricMode.value = "off";
  ["overlayDensity", "lineWork", "plasticShine"].forEach((id) => setRange(id, 0));
  impulseRangeIds.forEach((id) => setRange(id, id === "impulseBend" || id === "impulseReadability" ? controls[id].defaultValue || 0 : 0));
  electricRangeIds.forEach((id) => setRange(id, id === "electricFrequency" ? controls[id].defaultValue || 8 : 0));
  fxToggleIds.forEach((id) => {
    controls[id].checked = false;
  });
  state.toggles.mesh = false;
  state.toggles.letters = false;
  state.toggles.meshEdit = false;
  state.toggles.threeEdit = false;
  state.toggles.brush = false;
  state.toggles.pins = false;
  state.toggles.glyphPoints = false;
  state.toggles.ghost = false;
  state.toggles.trail = false;
  state.graphicStrokes = [];
  state.brushStrokes = [];
  state.pins = [];
  clearPhotoLayerCache();
  syncGraphicPresetButtons("");
  syncToggleButtons();
  updateOutputs();
  setRightPanelTab("photo");
  setStatus(photoImage ? "photo only: clean stage" : "photo only: загрузи фото");
  queueRender();
}

function loadPhotoFile(file) {
  if (!file) return;
  if (!file.type?.startsWith("image/")) {
    setStatus("это не image-файл");
    return;
  }
  const nextUrl = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
    photoObjectUrl = nextUrl;
    photoImage = img;
    state.photo = {
      name: file.name,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      version: Date.now(),
    };
    controls.photoModeToggle.checked = true;
    controls.lettersOnlyToggle.checked = false;
    controls.transparentToggle.checked = false;
    if (controls.textVisibleToggle) controls.textVisibleToggle.checked = false;
    clearPhotoLayerCache();
    updatePhotoStatus();
    syncToggleButtons();
    setRightPanelTab("photo");
    setStatus(`photo loaded: ${file.name}`);
    queueRender();
    scheduleUndoCapture();
    scheduleAutoSave();
  };
  img.onerror = () => {
    URL.revokeObjectURL(nextUrl);
    setStatus("photo load failed");
  };
  img.src = nextUrl;
}

function applyWorkflowMode(mode) {
  if (!mode) return;
  if (mode !== "manual-sculpt") {
    state.toggles.meshEdit = false;
    state.toggles.brush = false;
    state.toggles.pins = false;
    state.toggles.glyphPoints = false;
    state.toggles.threeEdit = false;
  }

  if (mode === "readable-poster") {
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setToggleSoft("audioReadableChaosToggle", true);
    setToggleSoft("readableBlastToggle", true);
    setValueSoft("audioRoleMode", "textlocked");
    setValueSoft("audioVisualMode", "readable");
    setValueSoft("audioMapping", "beatdeform");
    setValueSoft("graphicMode", "retro-signal");
    setValueSoft("graphicBrushMode", "trace");
    setValueSoft("strokeMode", "solid");
    setValueSoft("strokeAlign", "center");
    setValueSoft("fillMode", "solid");
    setValueSoft("filterMode", "threshold");
    setRangeSoft("audioReadableLock", 96);
    setRangeSoft("readableTextLock", 94);
    setRangeSoft("readableBlastAmount", 148);
    setRangeSoft("readableBlastAudio", 172);
    setRangeSoft("readableBlastDensity", 128);
    setRangeSoft("graphicDensity", 64);
    setRangeSoft("graphicLength", 118);
    setRangeSoft("lineWork", 52);
    setRangeSoft("motionFps", Math.max(num("motionFps"), 30));
    finishWorkflowMode(mode, "readable poster", "motion");
    return;
  }

  if (mode === "security-ref") {
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setValueSoft("layoutMode", "security");
    setValueSoft("fillMode", "transparent");
    setValueSoft("strokeMode", "edgedots");
    setValueSoft("strokeAlign", "outside");
    setValueSoft("textureMode", "toner");
    setValueSoft("filterMode", "threshold");
    setValueSoft("dotBodyMode", "edge");
    setValueSoft("graphicMode", "retro-terminal");
    setValueSoft("graphicBrushMode", "scanline");
    setValueSoft("impulseMode", "contour");
    setValueSoft("electricMode", "busgrid");
    setRangeSoft("strokeWidth", 14);
    setRangeSoft("strokeOffset", 6);
    setRangeSoft("outlineLayers", 1);
    setRangeSoft("outlineGap", 4);
    setRangeSoft("strokeBreak", 56);
    setRangeSoft("edgeDotSize", 20);
    setRangeSoft("edgeClump", 82);
    setRangeSoft("edgeSpread", 24);
    setRangeSoft("edgeBreak", 48);
    setRangeSoft("graphicDensity", 48);
    setRangeSoft("graphicDash", 64);
    setRangeSoft("lineWork", 68);
    applyLetterStagger("security");
    finishWorkflowMode(mode, "security dots", "style");
    return;
  }

  if (mode === "retro-audio") {
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setToggleSoft("audioReactiveToggle", true);
    setToggleSoft("audioBrushToggle", true);
    setToggleSoft("audioDropSceneToggle", true);
    setToggleSoft("audioOutlineToggle", true);
    setValueSoft("audioRoleMode", "graphiconly");
    setValueSoft("audioMapping", "pulsegrid");
    setValueSoft("audioVisualMode", "beatgrid");
    setValueSoft("audioBrushMode", "scanner");
    setValueSoft("audioDropSceneMode", "mono");
    setValueSoft("graphicMode", "retro-all");
    setValueSoft("graphicBrushMode", "scanline");
    setValueSoft("strokeMode", "pulsebeads");
    setValueSoft("strokeAlign", "outside");
    setValueSoft("filterMode", "threshold");
    setValueSoft("fillColor", "#ffffff");
    setValueSoft("strokeColor", "#ffffff");
    setValueSoft("meshColor", "#ffffff");
    setValueSoft("graphicColor", "#ffffff");
    setValueSoft("backgroundColor", "#000000");
    setRangeSoft("audioModeAmount", 168);
    setRangeSoft("audioBrushAmount", 162);
    setRangeSoft("audioOutlineAmount", 152);
    setRangeSoft("graphicDensity", 102);
    setRangeSoft("graphicLength", 156);
    setRangeSoft("graphicSpread", 132);
    setRangeSoft("motionFps", Math.max(num("motionFps"), 30));
    startAudioMeterLoop();
    finishWorkflowMode(mode, "retro audio", "motion");
    return;
  }

  if (mode === "three-type") {
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setValueSoft("threeMode", "electric");
    setValueSoft("electricMode", "corona");
    setValueSoft("impulseMode", "spark");
    setValueSoft("graphicMode", "retro-comet");
    setValueSoft("graphicBrushMode", "lightning");
    setRangeSoft("threeDepth", 128);
    setRangeSoft("threeBend", 86);
    setRangeSoft("threeSkew", 18);
    setRangeSoft("threeRotateX", -12);
    setRangeSoft("threeRotateY", 24);
    setRangeSoft("threeZoom", 118);
    setRangeSoft("electricVoltage", 112);
    setRangeSoft("electricArcs", 9);
    setRangeSoft("impulseSparks", 88);
    setRangeSoft("graphicDensity", 58);
    state.toggles.threeEdit = true;
    finishWorkflowMode(mode, "3D type", "shape");
    return;
  }

  if (mode === "photo-lab") {
    setToggleSoft("photoModeToggle", true);
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setToggleSoft("textVisibleToggle", false);
    setToggleSoft("stageGridToggle", false);
    setToggleSoft("stageShardsToggle", false);
    setValueSoft("photoFit", "cover");
    setValueSoft("photoBlend", "source-over");
    applyPhotoPreset("mono");
    finishWorkflowMode(mode, "photo lab", "photo");
    if (!photoImage) setStatus("photo lab: загрузи фото справа");
    return;
  }

  if (mode === "manual-sculpt") {
    setToggleSoft("lettersOnlyToggle", false);
    setToggleSoft("transparentToggle", false);
    setValueSoft("graphicBrushMode", "lightning");
    setToggleSoft("graphicDrawToggle", false);
    setValueSoft("graphicMode", controls.graphicMode?.value === "off" ? "retro-signal" : controls.graphicMode.value);
    state.toggles.letters = true;
    state.toggles.meshEdit = true;
    state.toggles.mesh = true;
    state.toggles.glyphPoints = true;
    state.toggles.brush = false;
    state.toggles.pins = false;
    state.toggles.threeEdit = false;
    finishWorkflowMode(mode, "manual sculpt", "edit");
  }
}

function applyCharacterControlPreset(name) {
  const preset = characterControlPresets[name];
  if (!preset) return;
  controls.charMode.value = preset.mode;
  Object.entries(preset.values).forEach(([id, value]) => setRange(id, value));
  baseTextSignature = "";
  tintCache.clear();
  updateOutputs();
  queueRender();
  setStatus(`character: ${name}`);
}

function syncGraphicPresetButtons(activeName = "") {
  document.querySelectorAll("[data-graphic-preset]").forEach((button) => {
    button.classList.toggle("active", button.dataset.graphicPreset === activeName);
  });
}

function syncGraphicTabs(tab = "layer") {
  document.querySelectorAll("[data-graphic-tab]").forEach((button) => {
    const active = button.dataset.graphicTab === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", active ? "true" : "false");
  });
  document.querySelectorAll("[data-graphic-tab-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.graphicTabPanel !== tab;
  });
}

function presetHasGraphicFx(fx = {}) {
  return fx.graphicPreset === true || fx.__graphicPreset === true;
}

function resetGraphicControls({ clearStrokes = true } = {}) {
  controls.graphicMode.value = defaultFx.graphicMode;
  controls.graphicBrushMode.value = defaultFx.graphicBrushMode;
  controls.graphicDrawToggle.checked = false;
  controls.graphicColor.value = defaultFx.graphicColor;
  graphicRangeIds.forEach((id) => {
    controls[id].value = defaultFx[id] ?? controls[id].defaultValue ?? 0;
  });
  if (clearStrokes) state.graphicStrokes = [];
  graphicLayerCache.clear();
  syncGraphicPresetButtons("");
}

function resetLayerStackControls() {
  if (controls.effectStackMode) controls.effectStackMode.value = "classic";
  if (controls.effectPostToggle) controls.effectPostToggle.checked = true;
  [
    ["layerBackgroundToggle", "layerBackgroundOpacity"],
    ["layerPhotoToggle", "layerPhotoOpacity"],
    ["layerTextToggle", "layerTextOpacity"],
    ["layerGraphicsToggle", "layerGraphicsOpacity"],
    ["layerImpulseToggle", "layerImpulseOpacity"],
    ["layerElectricToggle", "layerElectricOpacity"],
    ["layerAudioToggle", "layerAudioOpacity"],
  ].forEach(([toggleId, rangeId]) => {
    if (controls[toggleId]) controls[toggleId].checked = true;
    if (controls[rangeId]) setRangeSoft(rangeId, 100);
  });
  if (controls.textVisibleToggle) controls.textVisibleToggle.checked = true;
  updateOutputs();
  queueRender();
}

function setLayerState(layer, visible = true, opacity = 100) {
  const name = layer.charAt(0).toUpperCase() + layer.slice(1);
  const toggle = controls[`layer${name}Toggle`];
  const range = controls[`layer${name}Opacity`];
  if (toggle) toggle.checked = Boolean(visible);
  if (range) setRangeSoft(`layer${name}Opacity`, opacity);
}

function applyLayerStackPreset(name) {
  resetLayerStackControls();
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  if (name === "clean-photo") {
    controls.effectStackMode.value = "photo-clean";
    controls.photoModeToggle.checked = true;
    if (controls.textVisibleToggle) controls.textVisibleToggle.checked = false;
    if (controls.stageGridToggle) controls.stageGridToggle.checked = false;
    if (controls.stageShardsToggle) controls.stageShardsToggle.checked = false;
    setLayerState("background", true, 100);
    setLayerState("photo", true, 100);
    setLayerState("text", false, 0);
    setLayerState("graphics", false, 0);
    setLayerState("impulse", false, 0);
    setLayerState("electric", false, 0);
    setLayerState("audio", false, 0);
    setRightPanelTab("photo");
  } else if (name === "text-top") {
    controls.effectStackMode.value = "text-top";
    if (controls.textVisibleToggle) controls.textVisibleToggle.checked = true;
    setLayerState("text", true, 100);
    setLayerState("graphics", true, 72);
    setLayerState("impulse", true, 86);
    setLayerState("electric", true, 76);
    setRightPanelTab("layers");
  } else if (name === "graphics-only") {
    controls.effectStackMode.value = "graphics-top";
    if (controls.textVisibleToggle) controls.textVisibleToggle.checked = false;
    if (controls.stageGridToggle) controls.stageGridToggle.checked = false;
    setLayerState("background", true, 100);
    setLayerState("photo", false, 0);
    setLayerState("text", false, 0);
    setLayerState("graphics", true, 100);
    setLayerState("impulse", false, 0);
    setLayerState("electric", false, 0);
    setLayerState("audio", false, 0);
    if (controls.graphicMode?.value === "off") controls.graphicMode.value = "retro-all";
    setRangeSoft("graphicDensity", Math.max(86, num("graphicDensity")));
    setRightPanelTab("graphics");
  } else if (name === "audio-show") {
    controls.effectStackMode.value = "graphics-top";
    if (controls.audioReactiveToggle) controls.audioReactiveToggle.checked = true;
    if (controls.audioMeterOverlayToggle) controls.audioMeterOverlayToggle.checked = true;
    if (controls.textVisibleToggle) controls.textVisibleToggle.checked = true;
    setLayerState("text", true, 100);
    setLayerState("graphics", true, 94);
    setLayerState("impulse", true, 82);
    setLayerState("electric", true, 82);
    setLayerState("audio", true, 100);
    setRangeSoft("audioModeAmount", Math.max(135, Number(controls.audioModeAmount?.value || 0)));
    setRightPanelTab("motion");
    startAudioMeterLoop();
  }
  clearPhotoLayerCache();
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  graphicLayerCache.clear();
  queueRender();
  setStatus(`stack: ${name}`);
}

function resetSceneOverlays() {
  state.toggles.mesh = false;
  state.toggles.letters = false;
  state.toggles.meshEdit = false;
  state.toggles.threeEdit = false;
  state.toggles.brush = false;
  state.toggles.pins = false;
  state.toggles.glyphPoints = false;
  state.toggles.ghost = false;
  state.toggles.trail = false;
  controls.graphicDrawToggle.checked = false;
}

function applyGraphicControlPreset(name) {
  const preset = graphicControlPresets[name];
  if (!preset) return;
  controls.graphicMode.value = preset.mode;
  controls.graphicColor.value = preset.color;
  controls.graphicBrushMode.value = name === "hits" ? "star" : name === "snow" ? "packet" : name === "broken" ? "trace" : "impulse";
  Object.entries(preset.values).forEach(([id, value]) => setRange(id, value));
  if (name === "clean") state.graphicStrokes = [];
  if (name !== "clean") {
    controls.lettersOnlyToggle.checked = false;
    controls.transparentToggle.checked = false;
    controls.backgroundColor.value = "#000000";
    controls.fillColor.value = "#ffffff";
    controls.strokeColor.value = "#ffffff";
    controls.meshColor.value = "#ffffff";
    controls.shadowColor.value = "#000000";
    controls.filterMode.value = controls.filterMode.value === "none" ? "threshold" : controls.filterMode.value;
    setRange("fillAlpha", Math.max(num("fillAlpha"), 100));
  }
  syncGraphicPresetButtons(name);
  syncToggleButtons();
  updateOutputs();
  queueRender();
  setStatus(`graphic: ${name}`);
}

function revealSceneForGraphicMode() {
  if (!controls.graphicMode || controls.graphicMode.value === "off") return;
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  syncToggleButtons();
}

function applyFxValues(fx = {}) {
  const merged = { ...defaultFx, ...fx };
  const hasGraphicFx = presetHasGraphicFx(fx);
  controls.fillMode.value = merged.fillMode;
  controls.strokeMode.value = merged.strokeMode;
  controls.strokeAlign.value = merged.strokeAlign;
  controls.textureMode.value = merged.textureMode;
  controls.filterMode.value = merged.filterMode;
  controls.dotBodyMode.value = merged.dotBodyMode;
  controls.charMode.value = merged.charMode;
  controls.threeMode.value = merged.threeMode;
  controls.layoutMode.value = merged.layoutMode;
  controls.electricMode.value = merged.electricMode;
  controls.impulseMode.value = merged.impulseMode;
  controls.strokeColor.value = merged.strokeColor;
  controls.microText.value = merged.microText;
  fxRangeIds.forEach((id) => {
    controls[id].value = merged[id];
  });
  if (hasGraphicFx) {
    controls.graphicMode.value = merged.graphicMode;
    controls.graphicBrushMode.value = merged.graphicBrushMode;
    controls.graphicDrawToggle.checked = Boolean(merged.graphicDrawToggle);
    controls.graphicColor.value = merged.graphicColor;
    graphicRangeIds.forEach((id) => {
      controls[id].value = merged[id];
    });
  }
  layoutRangeIds.forEach((id) => {
    controls[id].value = merged[id];
  });
  electricRangeIds.forEach((id) => {
    controls[id].value = merged[id];
  });
  impulseRangeIds.forEach((id) => {
    controls[id].value = merged[id];
  });
  fxToggleIds.forEach((id) => {
    controls[id].checked = Boolean(merged[id]);
  });
}

function setReferenceRange(id, value) {
  if (!controls[id]) return;
  controls[id].value = String(value);
}

function setSecurityReferenceLook({ withOverlay = true } = {}) {
  controls.textInput.value = "security";
  controls.fillMode.value = "dotbody";
  controls.dotBodyMode.value = "full";
  controls.threeMode.value = "none";
  controls.strokeMode.value = "beads";
  controls.strokeAlign.value = "outside";
  controls.textureMode.value = "none";
  controls.filterMode.value = "none";
  controls.layoutMode.value = "security";
  controls.fillColor.value = "#d9d9d2";
  controls.shadowColor.value = "#6b6b66";
  controls.meshColor.value = "#f1efe7";
  controls.strokeColor.value = "#efede4";
  controls.backgroundColor.value = "#191918";
  controls.microText.value = "boot_fail_retry_sequence / data_wave_echo_noise / syntax_loop_active / mirror_reflection_unstable / reconstruction_partial";
  setReferenceRange("fontSize", 174);
  setReferenceRange("fontWeight", 900);
  setReferenceRange("tracking", -18);
  setReferenceRange("italic", 0);
  setReferenceRange("dotSize", 20);
  setReferenceRange("dotSpacing", 11);
  setReferenceRange("dotDropout", 4);
  setReferenceRange("dotJitter", 2);
  setReferenceRange("patternScale", 20);
  setReferenceRange("strokeWidth", 4);
  setReferenceRange("strokeOffset", 0);
  setReferenceRange("outlineLayers", 1);
  setReferenceRange("outlineGap", 4);
  setReferenceRange("strokeBreak", 2);
  setReferenceRange("inlineCut", 0);
  setReferenceRange("holePunch", 0);
  setReferenceRange("pixelate", 1);
  setReferenceRange("roughen", 0);
  setReferenceRange("edgeImpulse", 0);
  setReferenceRange("edgeClump", 0);
  setReferenceRange("edgeDotSize", 16);
  setReferenceRange("edgeSpread", 0);
  setReferenceRange("edgeBreak", 18);
  setReferenceRange("glow", 0);
  setReferenceRange("textureAmount", 0);
  setReferenceRange("threeDepth", 0);
  setReferenceRange("threeBend", 0);
  setReferenceRange("threeSkew", 0);
  setReferenceRange("threeRotateX", 0);
  setReferenceRange("threeRotateY", 0);
  setReferenceRange("threeRotateZ", 0);
  setReferenceRange("threeZoom", 100);
  setReferenceRange("threePerspective", 52);
  setReferenceRange("threeExtrude", 0);
  setReferenceRange("threeRelief", 0);
  setReferenceRange("threeLight", 52);
  setReferenceRange("filterAmount", 0);
  setReferenceRange("filterBlur", 0);
  setReferenceRange("filterContrast", 100);
  setReferenceRange("filterFeedback", 0);
  controls.impulseMode.value = "off";
  setReferenceRange("impulseField", 0);
  setReferenceRange("impulseBend", 62);
  setReferenceRange("impulseBit", 0);
  setReferenceRange("impulseSparks", 0);
  setReferenceRange("impulseJump", 0);
  setReferenceRange("impulseDebris", 0);
  setReferenceRange("impulseTopo", 0);
  setReferenceRange("impulseBoot", 0);
  setReferenceRange("impulseReadability", 72);
  setReferenceRange("impulseRays", 0);
  setReferenceRange("impulseRings", 0);
  setReferenceRange("impulseTicks", 0);
  setReferenceRange("overlayDensity", withOverlay ? 70 : 0);
  setReferenceRange("lineWork", withOverlay ? 54 : 0);
  setReferenceRange("layoutSplit", 42);
  setReferenceRange("layoutTilt", -7);
  setReferenceRange("layoutInset", 18);
  setReferenceRange("plasticShine", 8);
  controls.techBoxesToggle.checked = withOverlay;
  controls.codeLinesToggle.checked = withOverlay;
  controls.browserStripToggle.checked = false;
  controls.badgesToggle.checked = withOverlay;
  controls.registrationToggle.checked = withOverlay;
  state.toggles.mesh = false;
  state.toggles.letters = false;
  state.toggles.meshEdit = false;
  state.toggles.threeEdit = false;
  state.toggles.brush = false;
  state.toggles.pins = false;
  state.toggles.glyphPoints = false;
  state.toggles.ghost = false;
  state.toggles.trail = false;
}

function applySecurityReferenceAction(action) {
  if (action === "full") {
    applyPreset("security");
    setSecurityReferenceLook({ withOverlay: true });
    applyLetterStagger("security");
    controls.threeMode.value = "signal";
    setReferenceRange("threeDepth", 74);
    setReferenceRange("threeBend", 92);
    setReferenceRange("threeSkew", 22);
    state.toggles.letters = false;
  } else if (action === "flat") {
    applyPreset("flatsecurity");
    setSecurityReferenceLook({ withOverlay: true });
    state.letterEdits = {};
    ["wave", "twist", "shear", "pinch", "jitter", "trail", "depth", "arc", "bulge", "perspective", "slice", "spin", "ripple", "blockShift", "fisheye", "vectorPull", "orbitWarp", "tunnelWarp", "fanWarp", "threeDepth", "threeBend", "threeSkew", "threeRotateX", "threeRotateY", "threeRotateZ", "threeExtrude", "threeRelief"].forEach((id) => setReferenceRange(id, 0));
    setReferenceRange("threeZoom", 100);
    setReferenceRange("threePerspective", 52);
    controls.threeMode.value = "none";
    setReferenceRange("layoutTilt", 0);
  } else if (action === "split") {
    controls.textInput.value = controls.textInput.value || "security";
    applyLetterStagger("security");
  } else if (action === "dense") {
    controls.fillMode.value = "dotbody";
    controls.dotBodyMode.value = "full";
    setReferenceRange("dotSize", 19);
    setReferenceRange("dotSpacing", 9);
    setReferenceRange("dotDropout", 1);
    setReferenceRange("dotJitter", 1);
    setReferenceRange("strokeWidth", 2);
    setReferenceRange("strokeBreak", 0);
  } else if (action === "big") {
    controls.fillMode.value = "dotbody";
    controls.dotBodyMode.value = "mixed";
    setReferenceRange("dotSize", 24);
    setReferenceRange("dotSpacing", 13);
    setReferenceRange("dotDropout", 5);
    setReferenceRange("dotJitter", 2);
    setReferenceRange("strokeWidth", 5);
    setReferenceRange("strokeBreak", 3);
  } else if (action === "word") {
    applyPreset("flatsecurity");
    setSecurityReferenceLook({ withOverlay: false });
    setReferenceRange("layoutTilt", 0);
    controls.strokeMode.value = "beads";
  } else if (action === "spine") {
    setSecurityReferenceLook({ withOverlay: false });
    applyLetterStagger("security");
    state.toggles.letters = false;
    controls.threeMode.value = "signal";
    setReferenceRange("threeDepth", 98);
    setReferenceRange("threeBend", 116);
    setReferenceRange("threeSkew", 32);
  } else if (action === "ladder") {
    setSecurityReferenceLook({ withOverlay: false });
    applyLetterStagger("security");
    state.toggles.letters = false;
    controls.threeMode.value = "ladder";
    setReferenceRange("threeDepth", 68);
    setReferenceRange("threeBend", 132);
    setReferenceRange("threeSkew", 36);
  } else if (action === "magnet") {
    setSecurityReferenceLook({ withOverlay: false });
    controls.threeMode.value = "magnet";
    controls.dotBodyMode.value = "mixed";
    setReferenceRange("dotSize", 22);
    setReferenceRange("dotSpacing", 11);
    setReferenceRange("dotDropout", 4);
    setReferenceRange("threeDepth", 124);
    setReferenceRange("threeBend", 108);
    setReferenceRange("threeSkew", 74);
  } else if (action === "zslant") {
    setSecurityReferenceLook({ withOverlay: false });
    controls.threeMode.value = "zslant";
    setReferenceRange("threeDepth", 145);
    setReferenceRange("threeBend", -28);
    setReferenceRange("threeSkew", 52);
  } else if (action === "overlay") {
    controls.layoutMode.value = "security";
    controls.techBoxesToggle.checked = true;
    controls.codeLinesToggle.checked = true;
    controls.badgesToggle.checked = true;
    controls.registrationToggle.checked = true;
    setReferenceRange("overlayDensity", 78);
    setReferenceRange("lineWork", 58);
    setReferenceRange("plasticShine", 8);
  } else if (action === "clean") {
    controls.techBoxesToggle.checked = false;
    controls.codeLinesToggle.checked = false;
    controls.browserStripToggle.checked = false;
    controls.badgesToggle.checked = false;
    controls.registrationToggle.checked = false;
    setReferenceRange("overlayDensity", 0);
    setReferenceRange("lineWork", 0);
    setReferenceRange("plasticShine", 0);
  }

  syncLetterStrip(true);
  syncLetterControls();
  syncCellControls();
  syncToggleButtons();
  updateOutputs();
  queueRender();
}

function applyPreset(name) {
  if (name?.startsWith("custom:")) {
    const entry = userPresets[name.slice(7)];
    if (!entry?.snapshot) return;
    restoreDesignSnapshot(entry.snapshot);
    controls.presetSelect.value = name;
    controls.userPresetName.value = entry.label || "";
    setStatus(`preset loaded: ${entry.label || name.slice(7)}`);
    return;
  }
  const preset = presets[name];
  if (!preset) return;
  activeWorkflowMode = "";
  syncWorkflowModeButtons("");
  if (controls.presetSelect) controls.presetSelect.value = name;
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  resetLayerStackControls();
  controls.textInput.value = preset.text;
  if ([...controls.fontSelect.options].some((option) => option.value === preset.font)) {
    controls.fontSelect.value = preset.font;
    void ensureSelectedGoogleFont();
  }
  const presetIncludesGraphics = presetHasGraphicFx(preset.fx);
  applyFxValues(preset.fx);
  if (!presetIncludesGraphics) {
    resetGraphicControls({ clearStrokes: true });
  }
  globalRangeIds.forEach((id) => {
    if (controls[id]) setRange(id, controls[id].defaultValue || 0);
  });
  Object.entries(preset.values).forEach(([id, value]) => setRange(id, value));
  controls.fillColor.value = preset.colors[0];
  controls.shadowColor.value = preset.colors[1];
  controls.meshColor.value = preset.colors[2];
  controls.backgroundColor.value = preset.colors[3];
  state.handles = preset.handles.map((point) => ({ ...point }));
  state.letterEdits = structuredClone(preset.letterEdits || {});
  state.cellEdits = structuredClone(preset.cellEdits || {});
  state.brushStrokes = structuredClone(preset.brushStrokes || []);
  if (presetIncludesGraphics) {
    state.graphicStrokes = structuredClone(preset.graphicStrokes || []);
  }
  state.pins = structuredClone(preset.pins || []);
  resetSceneOverlays();
  state.selectedLetter = 0;
  state.selectedPoint = "left";
  state.selectedCell = { col: Math.floor(CELL_COLS / 2), row: Math.floor(CELL_ROWS / 2) };
  syncLetterStrip(true);
  syncLetterControls();
  syncCellControls();
  syncToggleButtons();
  queueRender();
}

function resetEditor() {
  stopMotion();
  if (cameraStream) stopCameraReactor();
  applyPreset("aero");
  setRange("fontSize", 128);
  setRange("fontWeight", 900);
  setRange("tracking", -7);
  setRange("italic", 0);
  [
    "wave", "twist", "shear", "pinch", "jitter", "trail", "depth", "arc", "bulge",
    "perspective", "slice", "spin", "ripple", "blockShift", "fisheye",
    "vectorPull", "orbitWarp", "tunnelWarp", "fanWarp",
    "charLetterStagger", "charWidthFlux", "charEdgePull", "charCoreLock",
    "charSignalTear", "charGlyphTension", "charBaselineDrift", "charCounterPull",
    "charEdgeRipple", "charStemStretch", "charFragment", "charGravity",
    "charContourInflate", "charTerminalDrag", "charCounterTwist", "charLetterRotate",
    "charStepQuantize", "charRouteBend", "charImpulseAngle", "charInkSpread",
    "threeDepth", "threeBend", "threeSkew", "threeRotateX", "threeRotateY",
    "threeRotateZ", "threeExtrude", "threeRelief",
  ].forEach((id) => setRange(id, 0));
  setRange("frequency", 2);
  setRange("charPhase", 0);
  setRange("threeZoom", 100);
  setRange("threePerspective", 52);
  setRange("threeLight", 52);
  controls.fillMode.value = "solid";
  controls.strokeMode.value = "solid";
  controls.textureMode.value = "none";
  controls.filterMode.value = "none";
  controls.dotBodyMode.value = "full";
  controls.threeMode.value = "none";
  controls.fillColor.value = "#efede4";
  controls.shadowColor.value = "#000000";
  controls.meshColor.value = "#efede4";
  controls.strokeColor.value = "#efede4";
  controls.backgroundColor.value = "#111111";
  state.handles = [
    { x: 0.1, y: 0.25 },
    { x: 0.9, y: 0.25 },
    { x: 0.9, y: 0.75 },
    { x: 0.1, y: 0.75 },
  ];
  state.toggles = { ...defaultState.toggles };
  state.keyframes = { a: null, b: null };
  state.activeVariant = -1;
  if (controls.editionText) controls.editionText.value = "HWF.EDITION";
  if (controls.textVisibleToggle) controls.textVisibleToggle.checked = true;
  if (controls.stageGridToggle) controls.stageGridToggle.checked = true;
  if (controls.stageShardsToggle) controls.stageShardsToggle.checked = true;
  controls.lettersOnlyToggle.checked = true;
  controls.transparentToggle.checked = true;
  controls.keyframeToggle.checked = false;
  controls.motionSmoothToggle.checked = true;
  if (controls.motionAutoQualityToggle) controls.motionAutoQualityToggle.checked = true;
  if (controls.cameraReactiveToggle) controls.cameraReactiveToggle.checked = false;
  if (controls.cameraPreviewToggle) controls.cameraPreviewToggle.checked = false;
  if (controls.cameraStageToggle) controls.cameraStageToggle.checked = false;
  if (controls.cameraReactionMode) controls.cameraReactionMode.value = "pulse";
  if (controls.cameraVideoStyle) controls.cameraVideoStyle.value = "mono";
  if (controls.cameraHandMode) controls.cameraHandMode.value = "breakup";
  if (controls.cameraVideoPlacement) controls.cameraVideoPlacement.value = "center";
  ["cameraSensitivity", "cameraAmount", "cameraDecay", "cameraSparks", "cameraVideoOpacity", "cameraVideoThreshold", "cameraVideoEdge", "cameraTrail", "cameraHandBreak", "cameraHandStretch", "cameraPixelTear"].forEach((id) => {
    if (controls[id]) setRange(id, controls[id].defaultValue || controls[id].value || 0);
  });
  if (controls.keyframeTransitionMode) controls.keyframeTransitionMode.value = "blend";
  if (controls.keyframeCycleMode) controls.keyframeCycleMode.value = "pingpong";
  if (controls.keyframeStagger) setRange("keyframeStagger", 28);
  if (controls.keyframeImpact) setRange("keyframeImpact", 75);
  if (controls.keyframeHold) setRange("keyframeHold", 8);
  controls.layoutMode.value = "free";
  controls.impulseMode.value = "off";
  controls.electricMode.value = "off";
  if (controls.audioVisualMode) controls.audioVisualMode.value = "off";
  if (controls.audioRoleMode) controls.audioRoleMode.value = "classic";
  if (controls.audioMeterOverlayToggle) controls.audioMeterOverlayToggle.checked = false;
  if (controls.audioModeAmount) setRange("audioModeAmount", 135);
  if (controls.audioTriggerSharpness) setRange("audioTriggerSharpness", 120);
  if (controls.audioMeterOverlaySize) setRange("audioMeterOverlaySize", 92);
  if (controls.audioReadableChaosToggle) controls.audioReadableChaosToggle.checked = false;
  if (controls.audioBrushToggle) controls.audioBrushToggle.checked = false;
  if (controls.audioDropSceneToggle) controls.audioDropSceneToggle.checked = false;
  if (controls.audioOutlineToggle) controls.audioOutlineToggle.checked = false;
  if (controls.audioReadableLock) setRange("audioReadableLock", 92);
  if (controls.audioBrushAmount) setRange("audioBrushAmount", 115);
  if (controls.audioOutlineAmount) setRange("audioOutlineAmount", 120);
  if (controls.audioBrushMode) controls.audioBrushMode.value = "impulse";
  if (controls.audioDropSceneMode) controls.audioDropSceneMode.value = "overload";
  controls.readableBlastToggle.checked = false;
  controls.photoModeToggle.checked = false;
  controls.photoFit.value = "cover";
  controls.photoBlend.value = "source-over";
  if (controls.photoPalette) controls.photoPalette.value = "natural";
  if (controls.photoMaskShape) controls.photoMaskShape.value = "none";
  if (controls.photoKeyMode) controls.photoKeyMode.value = "off";
  if (controls.photoWarpMode) controls.photoWarpMode.value = "wave";
  photoRangeIds.forEach((id) => {
    if (controls[id]) setRange(id, controls[id].defaultValue || controls[id].value || 0);
  });
  if (controls.effectStackMode) controls.effectStackMode.value = "classic";
  if (controls.effectPostToggle) controls.effectPostToggle.checked = true;
  [
    "layerBackgroundToggle",
    "layerPhotoToggle",
    "layerTextToggle",
    "layerGraphicsToggle",
    "layerImpulseToggle",
    "layerElectricToggle",
    "layerAudioToggle",
  ].forEach((id) => {
    if (controls[id]) controls[id].checked = true;
  });
  layerRangeIds.forEach((id) => {
    if (controls[id]) setRange(id, 100);
  });
  clearPhotoLayerCache();
  syncPhotoPresetButtons("");
  controls.graphicMode.value = "off";
  controls.graphicBrushMode.value = "impulse";
  controls.graphicDrawToggle.checked = false;
  if (controls.flashStyle) controls.flashStyle.value = "retro";
  if (controls.flashPlacement) controls.flashPlacement.value = "around";
  ["flashCount", "flashSize", "flashSpread", "flashEntropy", "flashRays", "flashTrail"].forEach((id) => {
    if (controls[id]) setRange(id, controls[id].defaultValue || 0);
  });
  controls.graphicColor.value = "#f2f2ec";
  graphicRangeIds.forEach((id) => {
    setRange(id, defaultFx[id] ?? controls[id].defaultValue ?? 0);
  });
  ["overlayDensity", "lineWork", "plasticShine"].forEach((id) => setRange(id, 0));
  ["impulseField", "impulseBit", "impulseSparks", "impulseJump", "impulseDebris", "impulseTopo", "impulseBoot", "impulseRays", "impulseRings", "impulseTicks"].forEach((id) => setRange(id, 0));
  ["electricVoltage", "electricCurrent", "electricStatic", "electricArcs", "electricTraces", "electricNeon", "electricOverload"].forEach((id) => setRange(id, 0));
  fxToggleIds.forEach((id) => {
    controls[id].checked = false;
  });
  state.graphicStrokes = [];
  state.brushStrokes = [];
  state.pins = [];
  controls.keyframeBlend.value = 0;
  syncGraphicPresetButtons("");
  syncGraphicTabs("layer");
  activeWorkflowMode = "";
  syncWorkflowModeButtons("");
  syncToggleButtons();
  syncMotionButtons();
  syncVariantStrip();
  updateOutputs();
  tintCache.clear();
  graphicLayerCache.clear();
  queueRender();
}

function randomize() {
  const random = (min, max) => Math.round(min + Math.random() * (max - min));
  const randomFloat = (min, max) => (min + Math.random() * (max - min)).toFixed(1);
  setRange("wave", random(-85, 85));
  setRange("frequency", randomFloat(1.2, 8.8));
  setRange("twist", random(-125, 125));
  setRange("shear", random(-115, 115));
  setRange("pinch", random(-80, 80));
  setRange("jitter", random(0, 76));
  setRange("trail", random(10, 120));
  setRange("depth", random(15, 130));
  setRange("arc", random(-120, 120));
  setRange("bulge", random(-110, 110));
  setRange("perspective", random(-115, 115));
  setRange("slice", random(-110, 110));
  setRange("spin", random(-90, 90));
  setRange("ripple", random(-90, 90));
  setRange("blockShift", random(-80, 80));
  setRange("fisheye", random(-90, 90));
  setRange("vectorPull", random(-120, 120));
  setRange("orbitWarp", random(-110, 110));
  setRange("tunnelWarp", random(-120, 120));
  setRange("fanWarp", random(-110, 110));
  controls.threeMode.value = randomChoice(["none", "signal", "ladder", "magnet", "zslant", "ribbon", "fold", "vortex", "curl", "slabs", "tunnel", "electric", "plasma", "capacitor"]);
  setRange("threeDepth", controls.threeMode.value === "none" ? 0 : random(28, 180));
  setRange("threeBend", controls.threeMode.value === "none" ? 0 : random(-128, 128));
  setRange("threeSkew", controls.threeMode.value === "none" ? 0 : random(-105, 105));
  setRange("threeRotateX", controls.threeMode.value === "none" ? 0 : random(-28, 28));
  setRange("threeRotateY", controls.threeMode.value === "none" ? 0 : random(-34, 34));
  setRange("threeRotateZ", controls.threeMode.value === "none" ? 0 : random(-10, 10));
  setRange("threeZoom", random(82, 130));
  setRange("threePerspective", random(32, 72));
  setRange("threeExtrude", controls.threeMode.value === "none" ? 0 : random(0, 110));
  setRange("threeRelief", controls.threeMode.value === "none" ? 0 : random(0, 90));
  setRange("threeLight", random(34, 126));
  setRange("edgeImpulse", random(18, 132));
  setRange("edgeClump", random(20, 96));
  setRange("edgeDotSize", random(9, 28));
  setRange("edgeSpread", random(10, 90));
  setRange("edgeBreak", random(12, 84));
  controls.filterMode.value = randomChoice(["none", "none", "bloom", "chromatic", "lcd", "crt", "xerox", "thermal", "invert", "threshold"]);
  setRange("filterAmount", controls.filterMode.value === "none" ? 0 : random(18, 118));
  setRange("filterBlur", controls.filterMode.value === "none" ? 0 : random(0, 20));
  setRange("filterContrast", controls.filterMode.value === "none" ? 100 : random(80, 210));
  setRange("filterFeedback", controls.filterMode.value === "none" ? 0 : random(0, 92));
  controls.electricMode.value = randomChoice(["off", "arcs", "circuit", "scope", "magnetic", "static", "iontrail", "busgrid", "corona", "neon", "current", "overload", "pcb", "full"]);
  setRange("electricVoltage", controls.electricMode.value === "off" ? 0 : random(24, 128));
  setRange("electricCurrent", controls.electricMode.value === "off" ? 0 : random(18, 118));
  setRange("electricFrequency", randomFloat(3, 14));
  setRange("electricStatic", controls.electricMode.value === "off" ? 0 : random(8, 96));
  setRange("electricArcs", controls.electricMode.value === "off" ? 0 : random(1, 12));
  setRange("electricTraces", controls.electricMode.value === "off" ? 0 : random(16, 110));
  setRange("electricNeon", controls.electricMode.value === "off" ? 0 : random(12, 110));
  setRange("electricOverload", controls.electricMode.value === "off" ? 0 : random(0, 96));
  controls.impulseMode.value = randomChoice(["off", "field", "contour", "spark", "mono", "full"]);
  setRange("impulseField", controls.impulseMode.value === "off" ? 0 : random(18, 128));
  setRange("impulseBend", random(34, 116));
  setRange("impulseBit", controls.impulseMode.value === "off" ? 0 : random(0, 112));
  setRange("impulseSparks", controls.impulseMode.value === "off" ? 0 : random(0, 106));
  setRange("impulseJump", controls.impulseMode.value === "off" ? 0 : random(0, 108));
  setRange("impulseDebris", controls.impulseMode.value === "off" ? 0 : random(0, 112));
  setRange("impulseTopo", controls.impulseMode.value === "off" ? 0 : random(0, 112));
  setRange("impulseBoot", controls.impulseMode.value === "off" ? 0 : random(0, 86));
  setRange("impulseReadability", random(46, 92));
  setRange("impulseRays", controls.impulseMode.value === "off" ? 0 : random(0, 112));
  setRange("impulseRings", controls.impulseMode.value === "off" ? 0 : random(0, 96));
  setRange("impulseTicks", controls.impulseMode.value === "off" ? 0 : random(0, 118));
  state.handles = state.handles.map((point, index) => ({
    x: Math.min(0.92, Math.max(0.08, point.x + (Math.random() - 0.5) * 0.28 + (index % 2 ? 0.04 : -0.04))),
    y: Math.min(0.88, Math.max(0.12, point.y + (Math.random() - 0.5) * 0.26)),
  }));
  updateOutputs();
  queueRender();
}

function mutateDesign(intensity = 0.6) {
  const locks = {
    text: controls.lockTextToggle.checked,
    font: controls.lockFontToggle.checked,
    color: controls.lockColorToggle.checked,
    layout: controls.lockLayoutToggle.checked,
    fx: controls.lockFxToggle.checked,
    deform: controls.lockDeformToggle.checked,
  };

  if (!locks.text && Math.random() < 0.35 * intensity) {
    const tools = ["upper", "lower", "alt", "reverse", "spaced"];
    applyTextTool(randomChoice(tools));
  }

  if (!locks.font) {
    const options = [...controls.fontSelect.options].map((option) => option.value);
    controls.fontSelect.value = randomChoice(options);
    setRange("fontSize", randomInt(84, 198));
    setRange("fontWeight", randomChoice([500, 650, 800, 900, 950]));
    setRange("tracking", randomInt(-18, 16));
    setRange("italic", randomInt(-14, 14));
  }

  if (!locks.deform) {
    setRange("wave", randomInt(-90, 90) * intensity);
    setRange("frequency", randomBetween(1.2, 8.8).toFixed(1));
    setRange("twist", randomInt(-130, 130) * intensity);
    setRange("shear", randomInt(-120, 120) * intensity);
    setRange("pinch", randomInt(-85, 85) * intensity);
    setRange("jitter", randomInt(4, 80) * intensity);
    setRange("trail", randomInt(0, 120) * intensity);
    setRange("depth", randomInt(10, 130) * intensity);
    setRange("arc", randomInt(-140, 140) * intensity);
    setRange("bulge", randomInt(-120, 120) * intensity);
    setRange("perspective", randomInt(-120, 120) * intensity);
    setRange("slice", randomInt(-120, 120) * intensity);
    setRange("spin", randomInt(-95, 95) * intensity);
    setRange("ripple", randomInt(-95, 95) * intensity);
    setRange("blockShift", randomInt(-90, 90) * intensity);
    setRange("fisheye", randomInt(-95, 95) * intensity);
    setRange("vectorPull", randomInt(-140, 140) * intensity);
    setRange("orbitWarp", randomInt(-130, 130) * intensity);
    setRange("tunnelWarp", randomInt(-140, 140) * intensity);
    setRange("fanWarp", randomInt(-130, 130) * intensity);
    controls.threeMode.value = randomChoice(["none", "signal", "ladder", "magnet", "zslant", "ribbon", "fold", "vortex", "curl", "slabs", "tunnel", "electric", "plasma", "capacitor"]);
    setRange("threeDepth", controls.threeMode.value === "none" ? 0 : randomInt(36, 190) * intensity);
    setRange("threeBend", controls.threeMode.value === "none" ? 0 : randomInt(-145, 145) * intensity);
    setRange("threeSkew", controls.threeMode.value === "none" ? 0 : randomInt(-120, 120) * intensity);
    setRange("threeRotateX", controls.threeMode.value === "none" ? 0 : randomInt(-34, 34) * intensity);
    setRange("threeRotateY", controls.threeMode.value === "none" ? 0 : randomInt(-42, 42) * intensity);
    setRange("threeRotateZ", controls.threeMode.value === "none" ? 0 : randomInt(-16, 16) * intensity);
    setRange("threeZoom", randomInt(78, 138));
    setRange("threePerspective", randomInt(26, 78));
    setRange("threeExtrude", controls.threeMode.value === "none" ? 0 : randomInt(0, 150) * intensity);
    setRange("threeRelief", controls.threeMode.value === "none" ? 0 : randomInt(0, 120) * intensity);
    setRange("threeLight", randomInt(28, 132));
    state.handles = state.handles.map((point, index) => ({
      x: Math.min(0.96, Math.max(0.04, point.x + (Math.random() - 0.5) * 0.36 * intensity + (index % 2 ? 0.03 : -0.03))),
      y: Math.min(0.94, Math.max(0.06, point.y + (Math.random() - 0.5) * 0.32 * intensity)),
    }));

    if (Math.random() < 0.75 * intensity) {
      const letters = textLetters();
      state.letterEdits = {};
      letters.forEach((_, index) => {
        if (Math.random() > 0.38 * intensity) return;
        state.letterEdits[index] = {
          x: randomInt(-52, 52),
          y: randomInt(-46, 46),
          scale: randomInt(70, 146),
          rotate: randomInt(-42, 42),
          wave: randomInt(-70, 70),
          twist: randomInt(-86, 86),
          pinch: randomInt(-58, 58),
          points: normalizeGlyphPoints({
            [randomChoice(glyphPointIds)]: { x: randomInt(-72, 72), y: randomInt(-72, 72) },
          }),
        };
      });
    }

    if (Math.random() < 0.65 * intensity) {
      state.cellEdits = {};
      const count = randomInt(2, 8);
      for (let i = 0; i < count; i += 1) {
        const col = randomInt(0, CELL_COLS - 1);
        const row = randomInt(0, CELL_ROWS - 1);
        state.cellEdits[cellKey(col, row)] = {
          x: randomInt(-80, 80),
          y: randomInt(-70, 70),
          scale: randomInt(70, 135),
          twist: randomInt(-70, 70),
          bulge: randomInt(-65, 65),
        };
      }
    }
  }

  if (!locks.fx) {
    controls.fillMode.value = randomChoice(["solid", "transparent", "gradient", "checker", "dotbody", "dots", "matrix", "stripes", "scan", "noise"]);
    controls.strokeMode.value = randomChoice(["solid", "double", "dotted", "broken", "tube", "beads", "ribbon", "boxed"]);
    controls.strokeAlign.value = randomChoice(["outside", "outside", "center", "inside"]);
    controls.textureMode.value = randomChoice(["none", "toner", "photocopy", "halftone", "dotfield", "pixelgrid", "security", "pcb", "barcode", "thermal", "glue", "dither"]);
    controls.filterMode.value = randomChoice(["none", "none", "bloom", "chromatic", "lcd", "crt", "xerox", "thermal", "invert", "threshold"]);
    controls.dotBodyMode.value = randomChoice(["full", "full", "mixed", "edge"]);
    setRange("fillAlpha", controls.fillMode.value === "transparent" ? 0 : randomInt(42, 100));
    setRange("patternScale", randomInt(6, 32));
    setRange("strokeWidth", randomInt(0, 26));
    setRange("strokeOffset", randomInt(0, 28));
    setRange("outlineLayers", randomChoice([1, 1, 2, 3, 4]));
    setRange("outlineGap", randomInt(0, 18));
    setRange("strokeBreak", randomInt(0, 92) * intensity);
    setRange("inlineCut", randomInt(0, 95) * intensity);
    setRange("holePunch", randomInt(0, 115) * intensity);
    setRange("pixelate", randomChoice([1, 1, 2, 3, 4, 6, 9]));
    setRange("roughen", randomInt(0, 118) * intensity);
    setRange("dotSize", randomInt(9, 28));
    setRange("dotSpacing", randomInt(7, 24));
    setRange("dotDropout", randomInt(0, 42) * intensity);
    setRange("dotJitter", randomInt(0, 14) * intensity);
    setRange("edgeImpulse", randomInt(0, 140) * intensity);
    setRange("edgeClump", randomInt(0, 100) * intensity);
    setRange("edgeDotSize", randomInt(8, 30));
    setRange("edgeSpread", randomInt(8, 92));
    setRange("edgeBreak", randomInt(12, 86));
    setRange("glow", randomInt(0, 50) * intensity);
    setRange("textureAmount", randomInt(0, 115) * intensity);
    setRange("filterAmount", controls.filterMode.value === "none" ? 0 : randomInt(12, 132) * intensity);
    setRange("filterBlur", controls.filterMode.value === "none" ? 0 : randomInt(0, 24) * intensity);
    setRange("filterContrast", controls.filterMode.value === "none" ? 100 : randomInt(78, 220));
    setRange("filterFeedback", controls.filterMode.value === "none" ? 0 : randomInt(0, 112) * intensity);
    setRange("overlayDensity", randomInt(0, 120) * intensity);
    setRange("lineWork", randomInt(0, 120) * intensity);
    controls.electricMode.value = randomChoice(["off", "arcs", "circuit", "scope", "short", "magnetic", "static", "iontrail", "busgrid", "corona", "neon", "current", "hum", "overload", "polarity", "pcb", "full"]);
    setRange("electricVoltage", controls.electricMode.value === "off" ? 0 : randomInt(18, 130) * intensity);
    setRange("electricCurrent", controls.electricMode.value === "off" ? 0 : randomInt(16, 126) * intensity);
    setRange("electricFrequency", randomBetween(3, 15).toFixed(1));
    setRange("electricStatic", controls.electricMode.value === "off" ? 0 : randomInt(10, 110) * intensity);
    setRange("electricArcs", controls.electricMode.value === "off" ? 0 : randomInt(1, 16));
    setRange("electricTraces", controls.electricMode.value === "off" ? 0 : randomInt(12, 115) * intensity);
    setRange("electricNeon", controls.electricMode.value === "off" ? 0 : randomInt(8, 115) * intensity);
    setRange("electricOverload", controls.electricMode.value === "off" ? 0 : randomInt(0, 112) * intensity);
    controls.impulseMode.value = randomChoice(["off", "field", "contour", "spark", "mono", "full"]);
    setRange("impulseField", controls.impulseMode.value === "off" ? 0 : randomInt(0, 130) * intensity);
    setRange("impulseBend", randomInt(28, 124));
    setRange("impulseBit", controls.impulseMode.value === "off" ? 0 : randomInt(0, 118) * intensity);
    setRange("impulseSparks", controls.impulseMode.value === "off" ? 0 : randomInt(0, 112) * intensity);
    setRange("impulseJump", controls.impulseMode.value === "off" ? 0 : randomInt(0, 110) * intensity);
    setRange("impulseDebris", controls.impulseMode.value === "off" ? 0 : randomInt(0, 118) * intensity);
    setRange("impulseTopo", controls.impulseMode.value === "off" ? 0 : randomInt(0, 118) * intensity);
    setRange("impulseBoot", controls.impulseMode.value === "off" ? 0 : randomInt(0, 100) * intensity);
    setRange("impulseReadability", randomInt(34, 94));
    setRange("impulseRays", controls.impulseMode.value === "off" ? 0 : randomInt(0, 116) * intensity);
    setRange("impulseRings", controls.impulseMode.value === "off" ? 0 : randomInt(0, 100) * intensity);
    setRange("impulseTicks", controls.impulseMode.value === "off" ? 0 : randomInt(0, 120) * intensity);
    fxToggleIds.forEach((id) => {
      controls[id].checked = Math.random() < 0.35 + intensity * 0.32;
    });
  }

  if (!locks.layout) {
    controls.layoutMode.value = randomChoice(["free", "tag", "browser", "split", "pack", "security", "pcb", "poster", "vhs", "cassette", "floppy", "receipt", "terminal", "arcade", "minidisc", "teletext", "xerox", "rave"]);
    setRange("layoutSplit", randomInt(34, 72));
    setRange("layoutTilt", randomInt(-10, 10));
    setRange("layoutInset", randomInt(8, 70));
    setRange("plasticShine", randomInt(0, 100) * intensity);
  }

  if (!locks.color) {
    const palette = randomColor();
    controls.fillColor.value = palette[0];
    controls.shadowColor.value = palette[1];
    controls.meshColor.value = palette[2];
    controls.backgroundColor.value = palette[3];
    controls.strokeColor.value = randomChoice(palette);
  }

  state.activeVariant = -1;
  syncLetterStrip(true);
  syncLetterControls();
  syncCellControls();
  updateOutputs();
  baseTextSignature = "";
  tintCache.clear();
  queueRender();
}

function saveVariant(snapshot = captureDesignSnapshot()) {
  state.variants.push(snapshot);
  if (state.variants.length > 12) state.variants.shift();
  state.activeVariant = state.variants.length - 1;
  syncVariantStrip();
}

function syncVariantStrip() {
  const strip = document.querySelector("#variantStrip");
  if (!strip) return;
  strip.innerHTML = "";
  state.variants.forEach((_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "variant-chip";
    button.dataset.variant = String(index);
    button.textContent = `V${index + 1}`;
    button.classList.toggle("active", index === state.activeVariant);
    strip.append(button);
  });
}

function applyTextTool(tool) {
  const value = controls.textInput.value || "";
  if (!value) return;
  if (tool === "upper") {
    controls.textInput.value = value.toUpperCase();
  } else if (tool === "lower") {
    controls.textInput.value = value.toLowerCase();
  } else if (tool === "title") {
    controls.textInput.value = value.replace(/\S+/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
  } else if (tool === "alt") {
    controls.textInput.value = [...value].map((char, index) => (index % 2 ? char.toUpperCase() : char.toLowerCase())).join("");
  } else if (tool === "reverse") {
    controls.textInput.value = [...value].reverse().join("");
  } else if (tool === "stack") {
    controls.textInput.value = [...value.replace(/\s+/g, "")].join("\n");
  } else if (tool === "repeat") {
    controls.textInput.value = `${value}\n${value}`;
  } else if (tool === "spaced") {
    controls.textInput.value = [...value.replace(/\s+/g, "")].join(" ");
  }
  state.selectedLetter = 0;
  state.letterEdits = {};
  syncLetterStrip(true);
  syncLetterControls();
  queueRender();
}

async function loadFont(file) {
  const family = `Custom ${file.name.replace(/\.[^/.]+$/, "").slice(0, 18)}`;
  const data = await file.arrayBuffer();
  const font = new FontFace(family, data);
  await font.load();
  document.fonts.add(font);
  const option = document.createElement("option");
  option.value = family;
  option.textContent = family;
  controls.fontSelect.append(option);
  controls.fontSelect.value = family;
  setStatus(`${family} loaded`);
  queueRender();
}

function addFontOption(family, label = family) {
  const exists = [...controls.fontSelect.options].some((option) => option.value === family);
  if (!exists) {
    const option = document.createElement("option");
    option.value = family;
    option.textContent = label;
    controls.fontSelect.append(option);
  }
  controls.fontSelect.value = family;
}

const ALLOWED_FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

function parseGoogleFontInput(value) {
  const raw = value.trim();
  if (!raw) return null;

  if (/^https?:/i.test(raw)) {
    let url;
    try {
      url = new URL(raw);
    } catch (error) {
      throw new Error("Некорректный URL шрифта");
    }
    if (url.protocol !== "https:") {
      throw new Error("Разрешён только https для Google Fonts");
    }
    if (!ALLOWED_FONT_HOSTS.has(url.hostname)) {
      throw new Error(`Домен ${url.hostname} не разрешён`);
    }
    const familyParam = url.searchParams.get("family");
    const family = (familyParam || "Google Font").split(":")[0].replace(/\+/g, " ");
    return { family, href: url.toString() };
  }

  const family = raw.replace(/\s+/g, " ");
  const encodedFamily = family.replace(/\s+/g, "+");
  return {
    family,
    href: `https://fonts.googleapis.com/css2?family=${encodedFamily}&display=swap`,
  };
}

async function loadGoogleFontFromInput() {
  const parsed = parseGoogleFontInput(controls.googleFontInput.value);
  if (!parsed) return;

  await connectGoogleFont(parsed);
}

async function connectGoogleFont(parsed) {
  if (!loadedGoogleFonts.has(parsed.href)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = parsed.href;
    document.head.append(link);
    loadedGoogleFonts.add(parsed.href);

    await new Promise((resolve, reject) => {
      const timeout = window.setTimeout(resolve, 3200);
      link.addEventListener("load", () => {
        window.clearTimeout(timeout);
        resolve();
      });
      link.addEventListener("error", () => {
        window.clearTimeout(timeout);
        reject(new Error("Google Font request failed"));
      });
    });
  }

  addFontOption(parsed.family, `Google · ${parsed.family}`);
  try {
    await document.fonts.load(`${controls.fontWeight.value} ${controls.fontSize.value}px "${parsed.family}"`);
    await document.fonts.ready;
    setStatus(`${parsed.family} connected`);
  } catch (error) {
    setStatus(`${parsed.family} requested`);
  }
  queueRender();
}

async function ensureSelectedGoogleFont() {
  const option = controls.fontSelect?.selectedOptions?.[0];
  const family = option?.dataset?.googleFont;
  if (!family) return;
  try {
    await connectGoogleFont(parseGoogleFontInput(family));
  } catch (error) {
    setStatus(`${family} unavailable`);
    console.error(error);
  }
}

// Compose a human-readable export filename from the current text / track
// name. Falls back to a timestamp when nothing meaningful is available.
function exportFilenameSlug() {
  const sources = [
    currentTrackTags?.title,
    controls.photoModeToggle?.checked ? state.photo?.name : "",
    state.blockText ? state.blockText.split("\n").find((l) => l && !l.startsWith("---")) : "",
    controls.textInput?.value,
  ].filter(Boolean);
  const raw = (sources[0] || "").toString().toLowerCase().trim();
  const slug = raw
    .replace(/^#+\s*/, "")
    .replace(/[^a-z0-9а-яё\s-]+/gi, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  const stamp = new Date().toISOString().slice(0, 10);
  return slug ? `${slug}-${stamp}` : `typewarp-${stamp}-${Date.now().toString(36).slice(-5)}`;
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

function renderForExport(scale, { freezeReactive = false } = {}) {
  const displayWidth = canvas.clientWidth;
  const displayHeight = canvas.clientHeight;
  const oldWidth = canvas.width;
  const oldHeight = canvas.height;
  const oldStyleWidth = canvas.style.width;
  const oldStyleHeight = canvas.style.height;
  // Only set isExporting if caller explicitly wants the deterministic /
  // motion-paused path (used for animation export). For PNG snapshots we
  // want the live audio/motion state preserved so the saved frame matches
  // what's currently on screen.
  const wasExporting = isExporting;
  if (freezeReactive) isExporting = true;
  canvas.width = displayWidth * scale;
  canvas.height = displayHeight * scale;
  canvas.style.width = `${displayWidth}px`;
  canvas.style.height = `${displayHeight}px`;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  let renderedCanvas;
  try {
    render();
    renderedCanvas = document.createElement("canvas");
    renderedCanvas.width = canvas.width;
    renderedCanvas.height = canvas.height;
    renderedCanvas.getContext("2d").drawImage(canvas, 0, 0);
  } finally {
    isExporting = wasExporting;
  }
  canvas.width = oldWidth;
  canvas.height = oldHeight;
  canvas.style.width = oldStyleWidth;
  canvas.style.height = oldStyleHeight;
  ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
  queueRender();
  return renderedCanvas;
}

function exportPng() {
  const format = controls.imageExportFormat?.value || "png";
  const scale = controls.imageExportScale ? Number(controls.imageExportScale.value) : 2;
  const quality = controls.imageExportQuality ? Number(controls.imageExportQuality.value) / 100 : 0.92;
  const padding = controls.imageExportPadding ? Number(controls.imageExportPadding.value) : 0;
  const mimeMap = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp" };
  const mime = mimeMap[format] || "image/png";
  const ext = format === "jpeg" ? "jpg" : format;

  let sourceCanvas;
  if (scale === 1 && padding === 0) {
    sourceCanvas = canvas;
  } else {
    // Render once at requested scale, then copy that rendered frame before
    // restoring the visible canvas. Otherwise the 2x default export reads the
    // cleared display canvas and produces an empty transparent PNG.
    sourceCanvas = renderForExport(scale);
  }

  let exportCanvas;
  if (padding > 0) {
    const pad = padding * scale;
    exportCanvas = document.createElement("canvas");
    exportCanvas.width = sourceCanvas.width + pad * 2;
    exportCanvas.height = sourceCanvas.height + pad * 2;
    const ec = exportCanvas.getContext("2d");
    if (format !== "png") {
      // JPEG / WebP don't have transparency; fill with background color.
      ec.fillStyle = controls.backgroundColor?.value || "#ffffff";
      ec.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    }
    ec.drawImage(sourceCanvas, pad, pad);
  } else if (format !== "png" && controls.transparentToggle?.checked) {
    // Fill background for non-alpha formats.
    exportCanvas = document.createElement("canvas");
    exportCanvas.width = sourceCanvas.width;
    exportCanvas.height = sourceCanvas.height;
    const ec = exportCanvas.getContext("2d");
    ec.fillStyle = controls.backgroundColor?.value || "#ffffff";
    ec.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    ec.drawImage(sourceCanvas, 0, 0);
  } else {
    exportCanvas = sourceCanvas;
  }

  let dataUrl;
  try {
    dataUrl = format === "png"
      ? exportCanvas.toDataURL("image/png")
      : exportCanvas.toDataURL(mime, quality);
  } catch (error) {
    console.warn("image export failed, fallback to PNG", error);
    dataUrl = exportCanvas.toDataURL("image/png");
  }

  // Restore display canvas if we re-rendered at higher scale.
  if (scale !== 1) queueRender();

  const name = `${exportFilenameSlug()}.${ext}`;
  downloadDataUrl(dataUrl, name);
  setStatus(`${format.toUpperCase()} saved · ${scale}× · ${exportCanvas.width}×${exportCanvas.height}`);
  toast(`✓ ${format.toUpperCase()} saved · ${name}`, { variant: "info", ttl: 2200 });
}

function escapeXml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function svgImpulseGraphics(settings, width, height) {
  if (!impulseActive(settings)) return "";
  const parts = [];
  const field = impulseValue(settings, "impulseField") / 140;
  const topo = impulseValue(settings, "impulseTopo") / 120;
  const rays = impulseValue(settings, "impulseRays") / 120;
  const rings = impulseValue(settings, "impulseRings") / 120;
  const sparks = impulseValue(settings, "impulseSparks") / 120;
  const ticks = impulseValue(settings, "impulseTicks") / 120;
  const cx = width / 2;
  const cy = height / 2;
  const wordW = width * 0.52;
  const wordH = height * 0.24;
  const stroke = escapeXml(settings.strokeColor);
  const mesh = escapeXml(settings.meshColor);

  if (field > 0 || topo > 0) {
    const lines = Math.round(6 + (field + topo) * 18);
    for (let i = 0; i < lines; i += 1) {
      const t = lines <= 1 ? 0.5 : i / (lines - 1);
      const y = cy - wordH * 0.82 + t * wordH * 1.64;
      const amp = 4 + settings.impulseBend * 0.12;
      const segs = 18;
      let d = "";
      for (let j = 0; j <= segs; j += 1) {
        const u = j / segs;
        const x = cx - wordW * 0.62 + u * wordW * 1.24;
        const yy = y + Math.sin((u * 2.8 + i * 0.17) * Math.PI * 2) * amp * (0.3 + field + topo * 0.4);
        d += `${j ? "L" : "M"}${x.toFixed(1)} ${yy.toFixed(1)} `;
      }
      parts.push(`<path d="${d.trim()}" fill="none" stroke="${i % 2 ? mesh : stroke}" stroke-width="${(0.8 + Math.max(field, topo) * 2).toFixed(2)}" opacity="${(0.18 + Math.max(field, topo) * 0.45).toFixed(2)}"/>`);
    }
  }

  if (rings > 0) {
    const count = Math.round(2 + rings * 9);
    for (let i = 0; i < count; i += 1) {
      const t = (i + 1) / (count + 1);
      parts.push(`<ellipse cx="${(cx + (smoothNoise(i * 4) - 0.5) * width * 0.06).toFixed(1)}" cy="${(cy + (smoothNoise(i * 7) - 0.5) * height * 0.05).toFixed(1)}" rx="${(wordW * (0.24 + t * 0.72)).toFixed(1)}" ry="${(wordH * (0.2 + t * 0.72)).toFixed(1)}" fill="none" stroke="${mesh}" stroke-width="${(0.8 + rings * 2).toFixed(2)}" opacity="${(0.18 + rings * 0.36).toFixed(2)}" stroke-dasharray="${i % 2 ? "10 7" : "none"}"/>`);
    }
  }

  if (rays > 0 || ticks > 0 || sparks > 0) {
    const count = Math.round(18 + (rays + ticks + sparks) * 46);
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 ? -1 : 1;
      const x = cx - wordW * 0.5 + smoothNoise(i * 3.2) * wordW;
      const y = cy + (smoothNoise(i * 5.6) - 0.5) * wordH * 1.25;
      const len = 8 + smoothNoise(i * 8.1) * (22 + rays * 70);
      const angle = (smoothNoise(i * 11.2) - 0.5) * 0.9 + side * 0.2;
      const x2 = x + Math.cos(angle) * len * side;
      const y2 = y + Math.sin(angle) * len;
      if (rays > 0 && i % 3 === 0) parts.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${(0.8 + rays * 1.8).toFixed(2)}" opacity="${(0.2 + rays * 0.42).toFixed(2)}"/>`);
      if (ticks > 0 && i % 3 === 1) parts.push(`<path d="M${(x - 5).toFixed(1)} ${(y + 2).toFixed(1)} L${(x + 5).toFixed(1)} ${(y - 2).toFixed(1)}" stroke="${stroke}" stroke-width="${(0.7 + ticks * 1.5).toFixed(2)}" opacity="${(0.2 + ticks * 0.42).toFixed(2)}"/>`);
      if (sparks > 0 && i % 17 === 0) parts.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${(2 + sparks * 5).toFixed(1)}" fill="${stroke}" opacity="${(0.25 + sparks * 0.5).toFixed(2)}"/>`);
    }
  }

  return `<g id="impulse-graphics">${parts.join("")}</g>`;
}

function exportSvg() {
  const settings = activeSettings();
  const width = Math.round(canvas.clientWidth);
  const height = Math.round(canvas.clientHeight);
  const lines = settings.text.replace(/\r/g, "").split("\n").filter(Boolean);
  const safeLines = lines.length ? lines : ["type"];
  const fillOpacity = Math.max(0, Math.min(1, settings.fillAlpha / 100));
  const textFill = settings.fillMode === "transparent" || fillOpacity <= 0 ? "none" : escapeXml(settings.fillColor);
  const strokeWidth = Math.max(0, settings.strokeWidth + settings.strokeOffset * 0.35);
  const strokeAttr = strokeWidth > 0
    ? `stroke="${escapeXml(settings.strokeColor)}" stroke-width="${strokeWidth.toFixed(2)}" paint-order="stroke fill"`
    : "";
  const filterScale = Math.max(
    Math.abs(settings.wave) * 0.22,
    Math.abs(settings.twist) * 0.11,
    Math.abs(settings.jitter) * 0.24,
    Math.abs(settings.vectorPull) * 0.12,
    settings.roughen * 0.14,
  );
  const filter = filterScale > 1
    ? `<filter id="typewarp-displace" x="-30%" y="-40%" width="160%" height="180%"><feTurbulence type="fractalNoise" baseFrequency="${(0.006 + settings.frequency * 0.002).toFixed(4)}" numOctaves="2" seed="12"/><feDisplacementMap in="SourceGraphic" scale="${filterScale.toFixed(2)}"/></filter>`
    : "";
  const lineHeight = settings.fontSize * 0.92;
  const totalHeight = lineHeight * (safeLines.length - 1);
  const transform = [
    `translate(${width / 2} ${height / 2})`,
    settings.spin ? `rotate(${(settings.spin * 0.12).toFixed(2)})` : "",
    settings.shear ? `skewX(${(settings.shear * 0.16).toFixed(2)})` : "",
    settings.perspective ? `skewY(${(settings.perspective * 0.06).toFixed(2)})` : "",
  ].filter(Boolean).join(" ");
  const textNodes = safeLines.map((line, index) => {
    const y = -totalHeight / 2 + index * lineHeight;
    return `<text x="0" y="${y.toFixed(2)}" text-anchor="middle" dominant-baseline="middle">${escapeXml(line)}</text>`;
  }).join("");
  const background = settings.transparent || settings.lettersOnly
    ? ""
    : `<rect width="100%" height="100%" fill="${escapeXml(settings.backgroundColor)}"/>`;
  const impulse = svgImpulseGraphics(settings, width, height);
  const textGroup = settings.textVisible === false
    ? ""
    : `<g id="typewarp-text" transform="${transform}" ${filter ? 'filter="url(#typewarp-displace)"' : ""} font-family="${escapeXml(settings.fontFamily)}, sans-serif" font-size="${settings.fontSize}" font-weight="${settings.fontWeight}" font-style="${settings.italic ? "italic" : "normal"}" letter-spacing="${settings.tracking}" fill="${textFill}" fill-opacity="${fillOpacity.toFixed(3)}" ${strokeAttr}>${textNodes}</g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs>${filter}</defs>
${background}
${impulse}
${textGroup}
</svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, `${exportFilenameSlug()}.svg`);
  toast(`✓ SVG saved`, { variant: "info", ttl: 2000 });
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  setStatus("SVG exported as editable text/vector");
}

function animationStatus(message) {
  const node = document.querySelector("#animExportStatus");
  if (node) node.textContent = message;
  setStatus(message);
}

function animationDimensions() {
  const currentWidth = Math.max(160, Math.round(canvas.clientWidth));
  const currentHeight = Math.max(160, Math.round(canvas.clientHeight));
  const size = controls.animSize.value;
  if (size === "x2") return { width: currentWidth * 2, height: currentHeight * 2 };
  if (size === "hd") return { width: 1280, height: 720 };
  if (size === "fullhd") return { width: 1920, height: 1080 };
  if (size === "square") return { width: 1080, height: 1080 };
  if (size === "story") return { width: 1080, height: 1920 };
  if (size === "custom") {
    return {
      width: Math.min(3840, Math.max(160, Math.round(Number(controls.animWidth.value) || currentWidth))),
      height: Math.min(3840, Math.max(160, Math.round(Number(controls.animHeight.value) || currentHeight))),
    };
  }
  return { width: currentWidth, height: currentHeight };
}

function syncAnimationSizeFields() {
  if (!controls.animWidth || !controls.animHeight) return;
  const { width, height } = animationDimensions();
  if (controls.animSize.value !== "custom") {
    controls.animWidth.value = width;
    controls.animHeight.value = height;
  }
}

function animationOptions() {
  const dimensions = animationDimensions();
  return {
    ...dimensions,
    format: controls.animFormat.value,
    quality: controls.animQuality.value,
    fps: Math.min(60, Math.max(6, Math.round(num("animFps")))),
    duration: Math.min(12, Math.max(0.5, num("animDuration"))),
    bitrate: Math.max(1, num("animBitrate")) * 1000000,
  };
}

function beginAnimationCanvasExport(width, height, quality) {
  const restoreState = {
    width: canvas.width,
    height: canvas.height,
    styleWidth: canvas.style.width,
    styleHeight: canvas.style.height,
    transform: ctx.getTransform(),
    motionTime: state.motion.time,
    motionPlaying: state.motion.playing,
    motionLastFrame: state.motion.lastFrame,
    motionLastRender: state.motion.lastRender,
    quality: animationExportQuality,
  };

  if (state.motion.raf) cancelAnimationFrame(state.motion.raf);
  if (state.motion.timer) clearInterval(state.motion.timer);
  state.motion.raf = 0;
  state.motion.timer = 0;
  state.motion.playing = false;
  state.motion.lastFrame = 0;
  state.motion.lastRender = 0;
  isExporting = true;
  animationExportQuality = quality;
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  return () => {
    isExporting = false;
    animationExportQuality = restoreState.quality;
    state.motion.time = restoreState.motionTime;
    state.motion.playing = false;
    state.motion.lastFrame = 0;
    state.motion.lastRender = 0;
    canvas.width = restoreState.width;
    canvas.height = restoreState.height;
    canvas.style.width = restoreState.styleWidth;
    canvas.style.height = restoreState.styleHeight;
    ctx.setTransform(restoreState.transform);
    if (restoreState.motionPlaying) {
      state.motion.playing = true;
      state.motion.lastFrame = performance.now();
      state.motion.raf = requestAnimationFrame(motionFrame);
    }
    syncMotionButtons();
    queueRender();
  };
}

function renderAnimationFrameAt(time) {
  state.motion.time = time;
  render();
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function canvasToBlob(type = "image/png", quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function chooseVideoMime(format = "webm") {
  const formats = format === "mp4"
    ? [
        "video/mp4;codecs=avc1.42E01E",
        "video/mp4;codecs=avc1.42001E",
        "video/mp4;codecs=h264",
        "video/mp4",
      ]
    : [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
      ];
  return formats.find((mime) => window.MediaRecorder?.isTypeSupported?.(mime)) || "";
}

async function exportAnimationVideo(options, format = "webm") {
  if (!canvas.captureStream || !window.MediaRecorder) {
    animationStatus(`${format.toUpperCase()} export is not supported in this browser`);
    return;
  }
  const mimeType = chooseVideoMime(format);
  if (!mimeType && format === "mp4") {
    animationStatus("MP4 is not supported by this browser; choose WebM or PNG sequence");
    return;
  }
  const restore = beginAnimationCanvasExport(options.width, options.height, options.quality);
  const chunks = [];
  try {
    const stream = canvas.captureStream(options.fps);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: options.bitrate,
    });
    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunks.push(event.data);
    };
    let recorderError = null;
    recorder.onerror = (event) => {
      recorderError = event?.error || new Error("MediaRecorder failed");
    };
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start();
    const frames = Math.max(1, Math.round(options.duration * options.fps));
    const frameDelay = 1000 / options.fps;
    for (let frame = 0; frame <= frames; frame += 1) {
      const time = Math.min(options.duration, frame / options.fps);
      renderAnimationFrameAt(time);
      animationStatus(`recording ${format.toUpperCase()} ${Math.round((frame / frames) * 100)}%`);
      await wait(frameDelay);
    }
    recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
    await stopped;
    if (recorderError) throw recorderError;
    if (!chunks.length) throw new Error("recorder produced no data");
    const blob = new Blob(chunks, { type: mimeType || (format === "mp4" ? "video/mp4" : "video/webm") });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${exportFilenameSlug()}-${options.width}x${options.height}.${format}`);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    animationStatus(`${format.toUpperCase()} exported`);
  } finally {
    restore();
  }
}

async function exportAnimationWebm(options) {
  return exportAnimationVideo(options, "webm");
}

async function exportAnimationMp4(options) {
  return exportAnimationVideo(options, "mp4");
}

async function exportAnimationGif(options) {
  const restore = beginAnimationCanvasExport(options.width, options.height, options.quality);
  try {
    const frames = Math.max(1, Math.round(options.duration * options.fps));
    const delayCs = Math.max(2, Math.round(100 / options.fps));
    const writer = new ByteWriter();
    writer.ascii("GIF89a");
    writer.word(options.width);
    writer.word(options.height);
    writer.byte(0xf7);
    writer.byte(0);
    writer.byte(0);
    writer.array(gifPalette());
    writer.byte(0x21);
    writer.byte(0xff);
    writer.byte(11);
    writer.ascii("NETSCAPE2.0");
    writer.byte(3);
    writer.byte(1);
    writer.word(0);
    writer.byte(0);
    for (let frame = 0; frame < frames; frame += 1) {
      renderAnimationFrameAt(frame / options.fps);
      writeGifFrame(writer, ctx.getImageData(0, 0, options.width, options.height), options.width, options.height, delayCs);
      animationStatus(`encoding GIF ${Math.round(((frame + 1) / frames) * 100)}%`);
      if (frame % 3 === 0) await wait(0);
    }
    writer.byte(0x3b);
    const blob = new Blob([writer.uint8()], { type: "image/gif" });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${exportFilenameSlug()}-${options.width}x${options.height}.gif`);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    animationStatus("GIF exported");
  } finally {
    restore();
  }
}

async function exportAnimationPngZip(options) {
  const restore = beginAnimationCanvasExport(options.width, options.height, options.quality);
  try {
    const frames = Math.max(1, Math.round(options.duration * options.fps));
    const digits = String(frames).length;
    const files = [];
    for (let frame = 0; frame < frames; frame += 1) {
      renderAnimationFrameAt(frame / options.fps);
      const blob = await canvasToBlob("image/png");
      files.push({
        name: `frame-${String(frame + 1).padStart(digits, "0")}.png`,
        bytes: new Uint8Array(await blob.arrayBuffer()),
      });
      animationStatus(`packing PNG sequence ${Math.round(((frame + 1) / frames) * 100)}%`);
      if (frame % 2 === 0) await wait(0);
    }
    const zip = zipStored(files);
    const url = URL.createObjectURL(zip);
    downloadDataUrl(url, `${exportFilenameSlug()}-frames-${options.width}x${options.height}.zip`);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    animationStatus("PNG sequence ZIP exported");
  } finally {
    restore();
  }
}

async function exportAnimationSpritesheet(options) {
  const frames = Math.max(1, Math.round(options.duration * options.fps));
  const columns = Math.ceil(Math.sqrt(frames));
  const rows = Math.ceil(frames / columns);
  const sheetWidth = options.width * columns;
  const sheetHeight = options.height * rows;
  const maxSide = 16384;
  if (sheetWidth > maxSide || sheetHeight > maxSide) {
    animationStatus("spritesheet is too large: lower FPS, size, or duration");
    return;
  }
  const sheet = document.createElement("canvas");
  sheet.width = sheetWidth;
  sheet.height = sheetHeight;
  const sheetCtx = sheet.getContext("2d");
  const restore = beginAnimationCanvasExport(options.width, options.height, options.quality);
  try {
    for (let frame = 0; frame < frames; frame += 1) {
      renderAnimationFrameAt(frame / options.fps);
      const x = (frame % columns) * options.width;
      const y = Math.floor(frame / columns) * options.height;
      sheetCtx.drawImage(canvas, x, y);
      animationStatus(`building spritesheet ${Math.round(((frame + 1) / frames) * 100)}%`);
      if (frame % 2 === 0) await wait(0);
    }
    const blob = await new Promise((resolve) => sheet.toBlob(resolve, "image/png"));
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${exportFilenameSlug()}-sprites-${options.width}x${options.height}-${frames}f.png`);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    animationStatus(`spritesheet exported: ${columns}x${rows} frames`);
  } finally {
    restore();
  }
}

// SVG flipbook — N PNG frames embedded in a single SVG document with a CSS
// keyframe animation that flips visibility between them. Loops in any
// browser without JavaScript / video player. Lightweight for short loops.
async function exportAnimationSvgFlipbook(options) {
  const frames = Math.max(2, Math.min(60, Math.round(options.duration * options.fps)));
  const duration = options.duration;
  const restore = beginAnimationCanvasExport(options.width, options.height, options.quality);
  try {
    const dataUrls = [];
    for (let frame = 0; frame < frames; frame += 1) {
      renderAnimationFrameAt(frame / options.fps);
      dataUrls.push(canvas.toDataURL("image/png"));
      animationStatus(`SVG flipbook ${Math.round(((frame + 1) / frames) * 100)}%`);
      if (frame % 2 === 0) await wait(0);
    }
    const each = 100 / frames;
    const keyframes = dataUrls.map((_, i) => {
      const start = (i * each).toFixed(3);
      const end = ((i + 1) * each).toFixed(3);
      return `  .frame-${i} { animation: show 0s linear ${(i / frames * duration).toFixed(3)}s infinite; opacity: 0; }\n` +
             `  @keyframes show-${i} { ${start}% { opacity: 1; } ${end}% { opacity: 0; } }`;
    });
    const css = `<style><![CDATA[
  image { opacity: 0; }
${dataUrls.map((_, i) => `  #f${i} { animation: a${i} ${duration}s steps(1) infinite; }`).join("\n")}
${dataUrls.map((_, i) => {
  const start = (i / frames * 100).toFixed(3);
  const end = ((i + 1) / frames * 100).toFixed(3);
  return `  @keyframes a${i} { 0% { opacity: 0; } ${start}% { opacity: 1; } ${end}% { opacity: 0; } 100% { opacity: 0; } }`;
}).join("\n")}
]]></style>`;
    const images = dataUrls.map((url, i) =>
      `<image id="f${i}" href="${url}" x="0" y="0" width="${options.width}" height="${options.height}"/>`,
    ).join("\n");
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${options.width} ${options.height}" width="${options.width}" height="${options.height}">
${css}
${images}
</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${exportFilenameSlug()}-flipbook-${options.width}x${options.height}-${frames}f.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    animationStatus(`SVG flipbook: ${frames} frames, ${(blob.size / 1024).toFixed(0)} KB`);
  } finally {
    restore();
  }
}

async function exportAnimation() {
  if (buttons.exportAnimation.disabled) return;
  const options = animationOptions();
  buttons.exportAnimation.disabled = true;
  buttons.exportAnimation.textContent = "exporting";
  try {
    syncAnimationSizeFields();
    if (options.format === "mp4") await exportAnimationMp4(options);
    else if (options.format === "gif") await exportAnimationGif(options);
    else if (options.format === "pngzip") await exportAnimationPngZip(options);
    else if (options.format === "spritesheet") await exportAnimationSpritesheet(options);
    else if (options.format === "svgflip") await exportAnimationSvgFlipbook(options);
    else await exportAnimationWebm(options);
  } catch (error) {
    console.error(error);
    const detail = error && error.message ? `: ${error.message}` : "";
    animationStatus(`animation export failed${detail}`);
  } finally {
    buttons.exportAnimation.disabled = false;
    buttons.exportAnimation.textContent = "export";
    updateOutputs();
  }
}

function setTogglePressed(button, active) {
  if (!button) return;
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", active ? "true" : "false");
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function syncAudioUI() {
  const s = audioEngine.state;
  if (controls.audioPlayButton) {
    controls.audioPlayButton.disabled = !s.hasTrack;
    const label = s.playing ? "Pause" : "Play";
    controls.audioPlayButton.lastChild.nodeValue = ` ${label}`;
  }
  if (controls.audioClearButton) controls.audioClearButton.disabled = !s.hasTrack;
  if (controls.audioSeek) {
    controls.audioSeek.disabled = !s.hasTrack;
    if (s.duration > 0) {
      const ratio = s.currentTime / s.duration;
      if (!Number.isNaN(ratio)) controls.audioSeek.value = String(Math.round(ratio * 1000));
    } else {
      controls.audioSeek.value = "0";
    }
  }
  if (controls.audioTrackName) controls.audioTrackName.textContent = s.trackName || "—";
  if (controls.audioTimeReadout) controls.audioTimeReadout.textContent = `${formatTime(s.currentTime)} / ${formatTime(s.duration)}`;
  if (controls.audioStatusLabel) controls.audioStatusLabel.textContent = s.hasTrack ? (s.playing ? "playing" : "loaded") : "no track";
  // Sticky audio chip in the top bar.
  if (controls.audioChip) {
    controls.audioChip.hidden = !s.hasTrack;
    if (s.hasTrack) {
      const title = currentTrackTags?.title || s.trackName || "track";
      controls.audioChipName.textContent = title;
      controls.audioChipTime.textContent = formatTime(s.currentTime);
      // BPM source priority: live bands (during playback) → offline analysis
      // → engine's seeded estimator. This way the chip shows BPM the moment
      // analyzeFile completes, even before the user hits play.
      const bpm = lastAudioBands?.bpm
        || audioEngine.analysis?.bpm
        || audioEngine.bpmEstimator?.bpm
        || 0;
      controls.audioChipBpm.textContent = bpm > 0 ? `${bpm} BPM` : "— BPM";
    }
  }
  if (controls.audioDropText) controls.audioDropText.textContent = s.hasTrack ? s.trackName : "Загрузить трек или перетащить сюда";
}

function pumpAudioMeters() {
  drawWaveform();
  if (!controls.audioMeters) return;
  const bands = lastAudioBands;
  const setMeter = (band, value) => {
    const meter = controls.audioMeters.querySelector(`.audio-meter[data-band="${band}"] i`);
    if (meter) meter.style.transform = `scaleX(${Math.min(1, Math.max(0, value))})`;
  };
  setMeter("bass", bands.bass);
  setMeter("kick", bands.kick);
  setMeter("mid", bands.mid);
  setMeter("snare", bands.snare);
  setMeter("treble", bands.treble);
  setMeter("hat", bands.hat);
  // Extended readouts
  if (controls.audioBpmReadout) {
    const bpm = bands.bpm || audioEngine.analysis?.bpm || audioEngine.bpmEstimator?.bpm || 0;
    controls.audioBpmReadout.textContent = bpm > 0 ? String(bpm) : "—";
  }
  if (controls.audioCentroidReadout) {
    controls.audioCentroidReadout.textContent = bands.centroid ? Math.round(bands.centroid * 100) + "%" : "—";
  }
  if (controls.audioStereoReadout) {
    controls.audioStereoReadout.textContent = bands.stereo ? Math.round(bands.stereo * 100) + "%" : "—";
  }
  if (controls.audioDropReadout) {
    controls.audioDropReadout.classList.toggle("hot", bands.drop > 0.2);
    controls.audioDropReadout.style.opacity = String(Math.min(1, 0.35 + bands.drop * 0.85));
  }
  if (controls.audioSectionReadout) {
    lastAudioSection = audioEngine.state.hasTrack ? audioSectionFromBands(bands) : "idle";
    controls.audioSectionReadout.textContent = lastAudioSection === "idle" ? "—" : lastAudioSection;
  }
}

function startAudioMeterLoop() {
  if (audioMeterFrame) return;
  const tick = (now = performance.now()) => {
    // Marker crossings should fire regardless of the reactive toggle — they're
    // pure timeline events that apply the saved visual snapshot.
    if (audioEngine.state.hasTrack) {
      checkAudioMarkerCrossings();
      tickLyrics();
    }
    if (audioEngine.state.hasTrack && controls.audioReactiveToggle?.checked) {
      lastAudioBands = audioEngine.getBands();
      pumpAudioMeters();
      // Force a render even when motion isn't playing, but cap it to the
      // current quality target so beat reactivity stays usable on heavy scenes.
      if (audioEngine.state.playing && !state.motion.playing) {
        const autoQuality = Boolean(controls.motionAutoQualityToggle?.checked);
        let quality = controls.motionQuality?.value || "balanced";
        if (autoQuality && lastRenderCost > 46) {
          quality = "performance";
        } else if (autoQuality && lastRenderCost > 32 && quality === "full") {
          quality = "balanced";
        }
        let fpsCap = quality === "performance" ? 18 : quality === "balanced" ? 28 : 36;
        if (autoQuality && lastRenderCost > 60) fpsCap = Math.min(fpsCap, 12);
        else if (autoQuality && lastRenderCost > 44) fpsCap = Math.min(fpsCap, 18);
        const fps = Math.max(8, Math.min(fpsCap, num("motionFps") || 24));
        const interval = 1000 / fps;
        if (!lastAudioRenderAt || now - lastAudioRenderAt >= interval) {
          lastAudioRenderAt = now;
          queueRender();
        }
      }
    }
    audioMeterFrame = requestAnimationFrame(tick);
  };
  audioMeterFrame = requestAnimationFrame(tick);
}

async function loadAudioFromFile(file) {
  if (!file) return;
  try {
    setStatus(`loading ${file.name}…`);
    await audioEngine.loadFile(file);
    if (controls.audioReactiveToggle) controls.audioReactiveToggle.checked = true;
    lastAudioRenderAt = 0;
    // Markers belong to a specific track's timeline — reset them on new file.
    state.audioMarkers = [];
    lastMarkerPlaybackTime = 0;
    syncMarkersList();
    // Same for lyrics. Mode itself stays as the user left it.
    state.lyrics = [];
    lyricsLastPlaybackTime = 0;
    syncLyricsList();
    startAudioMeterLoop();
    renderAudioWaveform(file);
    toast(`✓ "${file.name}" loaded · React to audio is ON`, { variant: "info", ttl: 2800 });
    // Fingerprint + ID3 + saved profile lookup run in parallel.
    const [fingerprint, tags, analysis] = await Promise.all([
      fingerprintFile(file).catch(() => null),
      readId3Tags(file).catch(() => null),
      audioEngine.analyzeFile(file).catch((e) => {
        console.warn("[audio] analyzeFile failed:", e);
        return null;
      }),
    ]);
    currentTrackFingerprint = fingerprint;
    currentTrackTags = tags;
    // Force chip update right now — the offline BPM is already in
    // audioEngine.analysis, no need to wait for the meter loop.
    lastAudioBands = audioEngine.getBands();
    syncAudioUI();
    pumpAudioMeters();
    // Restore markers + lyrics if we've seen this track before.
    const savedCues = loadCuesForFingerprint(fingerprint);
    if (savedCues) {
      if (Array.isArray(savedCues.markers) && savedCues.markers.length) {
        state.audioMarkers = savedCues.markers;
        nextMarkerId = Math.max(...savedCues.markers.map((m) => m.id || 0), 0) + 1;
        syncMarkersList();
      }
      if (Array.isArray(savedCues.lyrics) && savedCues.lyrics.length) {
        state.lyrics = savedCues.lyrics;
        nextLyricsId = Math.max(...savedCues.lyrics.map((l) => l.id || 0), 0) + 1;
        syncLyricsList();
      }
      if (state.audioMarkers.length || state.lyrics.length) {
        drawWaveform();
        toast(`Восстановлено: ${state.audioMarkers.length} markers · ${state.lyrics.length} lyrics`, {
          variant: "info",
          ttl: 3200,
        });
      }
    }
    if (controls.generateProfileButton) controls.generateProfileButton.disabled = false;
    if (controls.generateAbPairButton) controls.generateAbPairButton.disabled = false;
    updateTrackProfileInfo();

    // If a saved profile exists for this fingerprint and auto-load is on,
    // restore it immediately.
    const existing = fingerprint ? getProfile(fingerprint) : null;
    if (existing && controls.autoLoadProfileToggle?.checked) {
      applyTrackProfile(existing.profile, { source: "stored" });
      setStatus(`audio + saved profile: ${tags?.title || file.name}${analysis?.bpm ? " · " + analysis.bpm + " BPM" : ""}`);
    } else {
      setStatus(`audio ready: ${tags?.title || file.name}${tags?.artist ? " · " + tags.artist : ""}${analysis?.bpm ? " · " + analysis.bpm + " BPM" : ""}`);
    }
    // If the user has no custom textInput yet, seed it from ID3 title.
    if (tags?.title && controls.textInput && controls.textInput.value === "underground") {
      controls.textInput.value = tags.title.toUpperCase();
      queueRender();
    }
    syncAudioUI();
    startAudioMeterLoop();
  } catch (error) {
    console.error(error);
    setStatus(`audio load failed: ${error.message || error}`);
  }
}

function updateTrackProfileInfo() {
  if (!controls.trackProfileInfo) return;
  if (!currentTrackFingerprint) {
    controls.trackProfileInfo.textContent = "profile: none";
    return;
  }
  const saved = getProfile(currentTrackFingerprint);
  const fpShort = currentTrackFingerprint.slice(0, 10);
  const titleBits = [];
  if (currentTrackTags?.title) titleBits.push(currentTrackTags.title);
  if (currentTrackTags?.artist) titleBits.push("· " + currentTrackTags.artist);
  const tagLine = titleBits.length ? titleBits.join(" ") : `id ${fpShort}`;
  if (saved) {
    controls.trackProfileInfo.textContent = `${tagLine} · ${saved.profile.family || "mono"} profile saved`;
  } else {
    controls.trackProfileInfo.textContent = `${tagLine} · no profile yet`;
  }
}

function applyTrackProfile(profile, { source = "generated" } = {}) {
  if (!profile) return;

  // Font / typography
  if (profile.fontFamily && controls.fontSelect) {
    // Ensure option exists in the select; if not, add it.
    let exists = false;
    for (const opt of controls.fontSelect.options) {
      if (opt.value === profile.fontFamily) { exists = true; break; }
    }
    if (!exists) {
      const opt = document.createElement("option");
      opt.value = profile.fontFamily;
      opt.textContent = profile.fontFamily;
      controls.fontSelect.appendChild(opt);
    }
    controls.fontSelect.value = profile.fontFamily;
  }
  if (typeof profile.fontWeight === "number") controls.fontWeight.value = String(profile.fontWeight);
  if (typeof profile.tracking === "number") controls.tracking.value = String(profile.tracking);
  if (typeof profile.italic === "number") controls.italic.value = String(profile.italic);

  // Warp values
  if (profile.values) {
    for (const k in profile.values) {
      if (controls[k]) controls[k].value = String(profile.values[k]);
    }
  }
  // FX
  if (profile.fx) {
    for (const k in profile.fx) {
      if (controls[k]) controls[k].value = String(profile.fx[k]);
    }
  }
  // Impulse
  if (profile.impulse) {
    for (const k in profile.impulse) {
      if (controls[k]) controls[k].value = String(profile.impulse[k]);
    }
  }
  // Layout
  if (profile.layout) {
    for (const k in profile.layout) {
      if (controls[k]) controls[k].value = String(profile.layout[k]);
    }
  }
  // Motion
  if (profile.motion) {
    if (profile.motion.motionPreset) {
      state.motion.preset = profile.motion.motionPreset;
    }
    if (typeof profile.motion.motionAmount === "number") controls.motionAmount.value = String(profile.motion.motionAmount);
    if (typeof profile.motion.motionWave === "number") controls.motionWave.value = String(profile.motion.motionWave);
    if (typeof profile.motion.motionTwist === "number") controls.motionTwist.value = String(profile.motion.motionTwist);
    if (typeof profile.motion.motionDrift === "number") controls.motionDrift.value = String(profile.motion.motionDrift);
    if (typeof profile.motion.motionEcho === "number") controls.motionEcho.value = String(profile.motion.motionEcho);
  }
  // Palette: [fill, mesh, shadow, background]
  if (profile.palette && profile.palette.length >= 4) {
    controls.fillColor.value = profile.palette[0];
    controls.meshColor.value = profile.palette[1];
    controls.shadowColor.value = profile.palette[2];
    controls.backgroundColor.value = profile.palette[3];
  }
  // Text tool (e.g. "upper")
  if (profile.textTool && typeof applyTextTool === "function") {
    applyTextTool(profile.textTool);
  }
  updateOutputs();
  syncToggleButtons();
  syncMotionButtons();
  queueRender();
  setStatus(`profile ${source}: ${profile.family || "mono"}`);
}

function generateAndApplyProfile() {
  if (!currentTrackFingerprint) return;
  const seed = hashToSeed(currentTrackFingerprint);
  // Use current short-window bands as the "spectrum signature" of the track.
  // If track is paused at start, fall back to neutral mid balance.
  const bands = audioEngine.state.hasTrack ? audioEngine.getBands() : { bass: 0.5, mid: 0.5, treble: 0.5, centroid: 0.4, stereo: 0.3, level: 0.5 };
  const profile = generateProfile(seed, bands);
  saveProfile(currentTrackFingerprint, { profile, tags: currentTrackTags || null });
  applyTrackProfile(profile, { source: "generated" });
  updateTrackProfileInfo();
}

// Pools for "Pair from presets" — keep them tied to the seed lists so every
// newly added mono / kinetic preset is immediately available in A/B morphs.
const MONO_LEANING_PRESETS = [
  ...monoImpulseSeeds.map(([name]) => name),
  ...monoImpulseExtraSeeds.map(([name]) => name),
  ...retroInkPresetNames.filter((_, index) => index % 2 === 0),
];
const KINETIC_LEANING_PRESETS = [
  ...kineticImpulseSeeds.map(([name]) => name),
  ...kineticImpulseExtraSeeds.map(([name]) => name),
  ...retroInkPresetNames.filter((_, index) => index % 2 === 1),
];

function populateSlotPickers() {
  if (!controls.slotPresetA || !controls.slotPresetB) return;
  const buildOptions = (selectEl, names, groupLabel, placeholder) => {
    selectEl.innerHTML = "";
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = placeholder;
    selectEl.appendChild(ph);
    const group = document.createElement("optgroup");
    group.label = groupLabel;
    names.forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = presetLabels[name] || name;
      group.appendChild(opt);
    });
    selectEl.appendChild(group);
  };
  // Slot A is the "mono" end of the morph, slot B is the "kinetic" end.
  // Restricting each picker to one family guarantees the two snapshots are
  // visually contrasting and the blend slider produces a visible difference.
  buildOptions(controls.slotPresetA, MONO_LEANING_PRESETS, "Mono impulse", "— mono → A —");
  buildOptions(controls.slotPresetB, KINETIC_LEANING_PRESETS, "Kinetic impulse", "— kinetic → B —");
  if (state.keyframes.presetA) controls.slotPresetA.value = state.keyframes.presetA;
  if (state.keyframes.presetB) controls.slotPresetB.value = state.keyframes.presetB;
}

// Reflect morph A/B state in the slot pickers UI (filled vs empty)
// and disable Blend slider / Auto-cycle while pair is incomplete.
function syncMorphSlotsUI() {
  const aRow = controls.slotPresetA?.closest(".slot-picker-row");
  const bRow = controls.slotPresetB?.closest(".slot-picker-row");
  const hasA = Boolean(state.keyframes?.a);
  const hasB = Boolean(state.keyframes?.b);
  if (aRow) {
    aRow.classList.toggle("filled", hasA);
    aRow.classList.toggle("empty", !hasA);
  }
  if (bRow) {
    bRow.classList.toggle("filled", hasB);
    bRow.classList.toggle("empty", !hasB);
  }
  const ready = hasA && hasB;
  if (controls.keyframeBlend) controls.keyframeBlend.disabled = !ready;
  if (controls.autoCycleToggle) controls.autoCycleToggle.disabled = !ready;
}

function assignPresetToSlot(slot, presetName) {
  const userText = controls.textInput ? controls.textInput.value : "";
  const userBlockText = state.blockText;
  const snap = applyAndSnapshotPreset(presetName, userText, userBlockText);
  if (slot === "a") state.keyframes.a = snap;
  else state.keyframes.b = snap;
  state.keyframes[slot === "a" ? "presetA" : "presetB"] = presetName;
  if (controls.keyframeToggle) controls.keyframeToggle.checked = true;
  if (controls.keyframeBlend) controls.keyframeBlend.value = slot === "a" ? "0" : "100";
  state._morphSide = slot;
  state._morphEndpoint = null;
  // Sync the OTHER slot picker (so it reflects the stored keyframe if any)
  if (slot === "a" && controls.slotPresetB && state.keyframes.presetB) {
    controls.slotPresetB.value = state.keyframes.presetB;
  }
  if (slot === "b" && controls.slotPresetA && state.keyframes.presetA) {
    controls.slotPresetA.value = state.keyframes.presetA;
  }
  if (slot === "a" && controls.slotPresetA) controls.slotPresetA.value = presetName;
  if (slot === "b" && controls.slotPresetB) controls.slotPresetB.value = presetName;
  updateOutputs();
  syncToggleButtons();
  syncMotionButtons();
  syncMorphSlotsUI();
  const label = presetLabels[presetName] || presetName;
  setStatus(`${slot.toUpperCase()} = ${label}`);
  queueRender();
}

function pickPresetFromGroup(group, { preferGraphics = false } = {}) {
  const available = group.filter((name) => presets[name] !== undefined);
  if (!available.length) return Object.keys(presets)[0];
  const pool = preferGraphics
    ? available.filter((name) => presetHasGraphicFx(presets[name]?.fx))
    : available;
  const finalPool = pool.length ? pool : available;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}

// Morph architecture: snapshot-based parameter interpolation.
// Pair both captures preset A and preset B as full snapshots; applyKeyframeSettings
// builds virtual render overrides for the whole 0→100 span. It must never
// restore snapshots during render or mutate the saved slots/controls, otherwise
// one side appears to reset or eat the other.

// Legacy preset-morph state cleaner — kept for snapshot compatibility but
// the prerender alpha-blend path is no longer used in render().
function clearPresetMorph() {
  state.morphActive = false;
  state.morphCanvases = null;
  state._morphSide = null;
}

// Apply a preset and capture its full state. The editor is LEFT on this
// preset so the user immediately sees it. Caller can move the user away
// later (e.g. by applying the other slot).
function applyAndSnapshotPreset(presetName, userText, userBlockText) {
  applyPreset(presetName);
  if (controls.textInput) controls.textInput.value = userText;
  if (userBlockText !== undefined) state.blockText = userBlockText;
  const snap = captureDesignSnapshot();
  if (snap.controls) snap.controls.textInput = userText;
  return snap;
}

function pairKeyframeFromPreset(slot, group) {
  const userText = controls.textInput ? controls.textInput.value : "";
  const userBlockText = state.blockText;
  const presetName = pickPresetFromGroup(group, { preferGraphics: true });
  // Apply the preset for real — user sees this preset right now.
  const snap = applyAndSnapshotPreset(presetName, userText, userBlockText);
  if (slot === "a") state.keyframes.a = snap;
  else state.keyframes.b = snap;
  state.keyframes[slot === "a" ? "presetA" : "presetB"] = presetName;
  if (controls.keyframeToggle) controls.keyframeToggle.checked = true;
  // Snap the blend slider to whichever slot we just set so the just-applied
  // preset is the one being shown (and endpoint-snap stays consistent).
  if (controls.keyframeBlend) controls.keyframeBlend.value = slot === "a" ? "0" : "100";
  state._morphSide = slot;
  state._morphEndpoint = null;
  if (slot === "a" && controls.slotPresetA) controls.slotPresetA.value = presetName;
  if (slot === "b" && controls.slotPresetB) controls.slotPresetB.value = presetName;
  if (slot === "a" && controls.slotPresetB && state.keyframes.presetB) controls.slotPresetB.value = state.keyframes.presetB;
  if (slot === "b" && controls.slotPresetA && state.keyframes.presetA) controls.slotPresetA.value = state.keyframes.presetA;
  updateOutputs();
  syncToggleButtons();
  syncMotionButtons();
  syncMorphSlotsUI();
  setStatus(`preset → ${slot.toUpperCase()}: ${presetName}`);
  queueRender();
}

function pairKeyframesFromPresets() {
  const userText = controls.textInput ? controls.textInput.value : "";
  const userBlockText = state.blockText;
  const presetA = pickPresetFromGroup(MONO_LEANING_PRESETS, { preferGraphics: true });
  const presetB = pickPresetFromGroup(KINETIC_LEANING_PRESETS, { preferGraphics: true });

  // Apply B first, snapshot it
  state.keyframes.b = applyAndSnapshotPreset(presetB, userText, userBlockText);
  state.keyframes.presetB = presetB;
  // Apply A second so editor ends up showing preset A
  state.keyframes.a = applyAndSnapshotPreset(presetA, userText, userBlockText);
  state.keyframes.presetA = presetA;

  if (controls.slotPresetA) controls.slotPresetA.value = presetA;
  if (controls.slotPresetB) controls.slotPresetB.value = presetB;
  if (controls.keyframeBlend) controls.keyframeBlend.value = "0";
  if (controls.keyframeToggle) controls.keyframeToggle.checked = true;
  state._morphSide = "a";
  state._morphEndpoint = null;
  updateOutputs();
  syncToggleButtons();
  syncMotionButtons();
  syncMorphSlotsUI();
  setStatus(`A=${presetA} ↔ B=${presetB} · drag Blend slider 0→100`);
  queueRender();
}

// Auto-cycle loop — drives the keyframeBlend slider with a sine wave so the
// user can watch (and screenshot) intermediate frames without playing motion
// or audio. Speed slider controls period.
let autoCycleFrame = 0;
let autoCycleStartTime = 0;
function autoCycleTick(now) {
  if (!controls.autoCycleToggle || !controls.autoCycleToggle.checked) {
    autoCycleFrame = 0;
    return;
  }
  if (!autoCycleStartTime) autoCycleStartTime = now;
  const speed = controls.autoCycleSpeed ? Number(controls.autoCycleSpeed.value) : 40;
  // Period in seconds: at speed=40, ~6s round-trip. At speed=200, ~1.2s.
  const period = 8000 / Math.max(1, speed);
  const t = ((now - autoCycleStartTime) % period) / period;
  const cycleMode = controls.keyframeCycleMode?.value || "pingpong";
  const hold = clamp01(Number(controls.keyframeHold?.value || 0) / 100);
  const applyHold = (phase) => {
    if (hold <= 0) return clamp01(phase);
    const cap = Math.min(0.45, hold);
    if (phase <= cap) return 0;
    if (phase >= 1 - cap) return 1;
    return clamp01((phase - cap) / Math.max(0.001, 1 - cap * 2));
  };
  let phase;
  if (cycleMode === "oneway") {
    phase = applyHold(t);
  } else if (cycleMode === "reverse") {
    phase = 1 - applyHold(t);
  } else {
    phase = applyHold(t < 0.5 ? t * 2 : (1 - t) * 2);
  }
  const eased = phase * phase * (3 - 2 * phase);
  if (controls.keyframeBlend) {
    const value = Math.round(eased * 100);
    if (controls.keyframeBlend.value !== String(value)) {
      controls.keyframeBlend.value = String(value);
      // Update <output> readout if any
      const out = controls.keyframeBlend.parentElement?.querySelector("output");
      if (out) out.textContent = String(value);
      // Make sure morph is on (otherwise blend slider is ignored)
      if (controls.keyframeToggle && !controls.keyframeToggle.checked) {
        controls.keyframeToggle.checked = true;
      }
      queueRender();
    }
  }
  autoCycleFrame = requestAnimationFrame(autoCycleTick);
}

function startAutoCycle() {
  if (autoCycleFrame) return;
  autoCycleStartTime = 0;
  autoCycleFrame = requestAnimationFrame(autoCycleTick);
}

function generateProfilePair() {
  if (!currentTrackFingerprint) return;
  const seedA = hashToSeed(currentTrackFingerprint);
  const seedB = (seedA ^ 0xfeedface) >>> 0;
  const bands = audioEngine.state.hasTrack ? audioEngine.getBands() : { bass: 0.5, mid: 0.5, treble: 0.5, centroid: 0.4, stereo: 0.3, level: 0.5 };
  // Force opposite ends with extreme contrast so morph is dramatic.
  const profileA = generateProfile(seedA, bands, { forceFamily: "mono", extreme: true });
  const profileB = generateProfile(seedB, bands, { forceFamily: "kinetic", extreme: true });

  // A: apply, snapshot, store
  applyTrackProfile(profileA, { source: "A" });
  state.keyframes.a = captureDesignSnapshot();

  // B: apply, snapshot, store
  applyTrackProfile(profileB, { source: "B" });
  state.keyframes.b = captureDesignSnapshot();

  // Restore A as the current state — morph will interpolate from there.
  applyTrackProfile(profileA, { source: "A (current)" });

  // Wire morph: enable keyframe blend, select profile-morph mapping.
  if (controls.keyframeToggle) controls.keyframeToggle.checked = true;
  if (controls.audioMapping) controls.audioMapping.value = "profilemorph";

  // Persist both for next session.
  saveProfile(currentTrackFingerprint, { profile: profileA, profileB, tags: currentTrackTags || null });
  setStatus(`A/B pair: ${profileA.family} ↔ ${profileB.family}`);
  updateTrackProfileInfo();
  syncMotionButtons();
}

function setupAudioEvents() {
  if (!controls.audioFileInput) return;

  audioEngine.subscribe(() => syncAudioUI());

  controls.audioFileInput.addEventListener("change", (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) loadAudioFromFile(file);
  });

  // Drag and drop on the drop label.
  const dropZone = document.querySelector("#audioDrop");
  if (dropZone) {
    ["dragenter", "dragover"].forEach((evt) => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.add("dragging");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragging");
      });
    });
    dropZone.addEventListener("drop", (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file && file.type && file.type.startsWith("audio/")) loadAudioFromFile(file);
    });
  }

  if (controls.audioPlayButton) {
    controls.audioPlayButton.addEventListener("click", () => {
      audioEngine.toggle();
    });
  }

  if (controls.audioClearButton) {
    controls.audioClearButton.addEventListener("click", () => {
      const previousTrack = audioEngine.state.trackName;
      audioEngine.release();
      if (controls.audioFileInput) controls.audioFileInput.value = "";
      if (previousTrack) {
        toast(`Audio cleared · ${previousTrack}`, { variant: "info", ttl: 2200 });
      }
      currentTrackFingerprint = null;
      currentTrackTags = null;
      lastAudioRenderAt = 0;
      lastAudioBands = {
        ...lastAudioBands,
        bass: 0, mid: 0, treble: 0, level: 0, onset: 0,
        kick: 0, snare: 0, hat: 0,
        kickHit: 0, snareHit: 0, hatHit: 0, onsetHit: 0,
        drop: 0, bpm: 0, bpmConfidence: 0, multi: [0,0,0,0,0,0,0,0],
        analysis: null,
      };
      pumpAudioMeters();
      if (controls.generateProfileButton) controls.generateProfileButton.disabled = true;
      if (controls.generateAbPairButton) controls.generateAbPairButton.disabled = true;
      updateTrackProfileInfo();
      syncAudioUI();
    });
  }

  if (controls.generateProfileButton) {
    controls.generateProfileButton.addEventListener("click", () => {
      generateAndApplyProfile();
    });
  }

  if (controls.generateAbPairButton) {
    controls.generateAbPairButton.addEventListener("click", () => {
      generateProfilePair();
    });
  }

  if (controls.pairFromPresetsAButton) {
    controls.pairFromPresetsAButton.addEventListener("click", () => {
      pairKeyframeFromPreset("a", MONO_LEANING_PRESETS);
    });
  }
  if (controls.pairFromPresetsBButton) {
    controls.pairFromPresetsBButton.addEventListener("click", () => {
      pairKeyframeFromPreset("b", KINETIC_LEANING_PRESETS);
    });
  }
  if (controls.pairFromPresetsBothButton) {
    controls.pairFromPresetsBothButton.addEventListener("click", () => {
      pairKeyframesFromPresets();
    });
  }

  // Slot pickers — explicit per-slot preset selection.
  populateSlotPickers();
  if (controls.slotPresetA) {
    controls.slotPresetA.addEventListener("change", () => {
      const name = controls.slotPresetA.value;
      if (name) assignPresetToSlot("a", name);
    });
  }
  if (controls.slotPresetB) {
    controls.slotPresetB.addEventListener("change", () => {
      const name = controls.slotPresetB.value;
      if (name) assignPresetToSlot("b", name);
    });
  }

  if (controls.autoCycleToggle) {
    controls.autoCycleToggle.addEventListener("change", () => {
      if (controls.autoCycleToggle.checked) {
        startAutoCycle();
        firstTimeHint(
          "autoCycle",
          "Blend slider движется автоматически между A и B. Лови кадр — Cmd+S.",
        );
      }
    });
  }

  if (controls.audioSeek) {
    controls.audioSeek.addEventListener("input", () => {
      const ratio = Number(controls.audioSeek.value) / 1000;
      if (audioEngine.state.duration > 0) {
        audioEngine.seek(ratio * audioEngine.state.duration);
      }
    });
  }
  if (controls.audioWaveform) {
    // Drag state for re-timing cues by dragging their vertical line.
    let waveformDrag = null;

    const ratioToTime = (clientX) => {
      const rect = controls.audioWaveform.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return ratio * audioEngine.state.duration;
    };

    const findCueNear = (clientX) => {
      if (!audioEngine.state.duration) return null;
      const rect = controls.audioWaveform.getBoundingClientRect();
      const px = clientX - rect.left;
      const tolerance = 6; // pixels
      const candidates = [];
      (state.audioMarkers || []).forEach((m) => {
        const x = (m.time / audioEngine.state.duration) * rect.width;
        if (Math.abs(x - px) <= tolerance) candidates.push({ dist: Math.abs(x - px), type: "marker", ref: m });
      });
      (state.lyrics || []).forEach((l) => {
        const x = (l.time / audioEngine.state.duration) * rect.width;
        if (Math.abs(x - px) <= tolerance) candidates.push({ dist: Math.abs(x - px), type: "lyric", ref: l });
      });
      candidates.sort((a, b) => a.dist - b.dist);
      return candidates[0] || null;
    };

    controls.audioWaveform.addEventListener("pointerdown", (event) => {
      if (!audioEngine.state.hasTrack || !audioEngine.state.duration) return;
      const hit = findCueNear(event.clientX);
      if (!hit) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      waveformDrag = { ...hit, startedAt: Date.now() };
      controls.audioWaveform.setPointerCapture?.(event.pointerId);
      controls.audioWaveform.style.cursor = "ew-resize";
    });

    controls.audioWaveform.addEventListener("pointermove", (event) => {
      if (!waveformDrag) return;
      const t = ratioToTime(event.clientX);
      if (waveformDrag.type === "marker") {
        waveformDrag.ref.time = t;
        state.audioMarkers.sort((a, b) => a.time - b.time);
        syncMarkersList();
      } else {
        waveformDrag.ref.time = t;
        state.lyrics.sort((a, b) => a.time - b.time);
        syncLyricsList();
      }
      drawWaveform();
    });

    const endDrag = (event) => {
      if (!waveformDrag) return;
      controls.audioWaveform.style.cursor = "";
      controls.audioWaveform.releasePointerCapture?.(event.pointerId);
      const wasDrag = Date.now() - waveformDrag.startedAt > 120;
      if (wasDrag) {
        scheduleSaveCues();
        scheduleAutoSave();
        toast(`${waveformDrag.type} → ${formatTime(waveformDrag.ref.time)}`, {
          variant: "info",
          ttl: 1400,
        });
      }
      waveformDrag = null;
    };
    controls.audioWaveform.addEventListener("pointerup", endDrag);
    controls.audioWaveform.addEventListener("pointercancel", endDrag);

    controls.audioWaveform.addEventListener("click", (event) => {
      // Skip click handling if a drag just completed (pointerup fires before
      // click). Suppress seek when shift-click adds a marker too.
      if (waveformDrag) return;
      if (!audioEngine.state.hasTrack || !audioEngine.state.duration) return;
      // If we click directly on a cue, treat as seek to its exact time so
      // it locks in. Otherwise free seek.
      const hit = findCueNear(event.clientX);
      if (event.shiftKey) {
        event.stopImmediatePropagation();
        addAudioMarker(ratioToTime(event.clientX));
        return;
      }
      audioEngine.seek(hit ? hit.ref.time : ratioToTime(event.clientX));
    });
  }
  if (controls.addMarkerButton) {
    controls.addMarkerButton.addEventListener("click", () => {
      addAudioMarker(audioEngine.state.currentTime || 0);
    });
  }
  if (controls.lyricsModeToggle) {
    controls.lyricsModeToggle.addEventListener("click", () => {
      toggleLyricsMode();
    });
  }
  if (controls.addLyricButton) {
    controls.addLyricButton.addEventListener("click", () => {
      if (!state.lyricsMode) toggleLyricsMode(true);
      const queued = peekLyricsQueue();
      const text = queued != null ? popLyricsQueue() : (controls.textInput?.value || "");
      addLyric(audioEngine.state.currentTime || 0, text);
    });
  }
  if (controls.lyricsTransitionSelect) {
    controls.lyricsTransitionSelect.addEventListener("change", () => {
      state.lyricsTransition = controls.lyricsTransitionSelect.value || "typewriter";
      scheduleAutoSave();
    });
  }
  if (controls.lyricsAnchorSelect) {
    controls.lyricsAnchorSelect.addEventListener("change", () => {
      state.lyricsAnchor = controls.lyricsAnchorSelect.value || "end";
      scheduleAutoSave();
    });
  }
  if (controls.lyricsDurationInput) {
    controls.lyricsDurationInput.addEventListener("input", () => {
      state.lyricsDuration = Math.max(0.05, Number(controls.lyricsDurationInput.value) || 0.6);
      scheduleAutoSave();
    });
  }
  if (controls.lyricsBulkLoadButton) {
    controls.lyricsBulkLoadButton.addEventListener("click", () => {
      loadLyricsBulkFromText(controls.lyricsBulkTextarea?.value || "");
    });
  }
  if (controls.lyricsBulkClearButton) {
    controls.lyricsBulkClearButton.addEventListener("click", () => {
      clearLyricsQueue();
    });
  }
  if (controls.lyricsResetAllButton) {
    controls.lyricsResetAllButton.addEventListener("click", () => {
      resetAllLyrics();
    });
  }
  if (controls.lyricsExportLrcButton) {
    controls.lyricsExportLrcButton.addEventListener("click", () => {
      exportLrc();
    });
  }
  if (controls.lyricsImportLrcButton) {
    controls.lyricsImportLrcButton.addEventListener("click", () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".lrc,.txt,text/plain";
      input.addEventListener("change", () => {
        const file = input.files?.[0];
        if (file) importLrcFromFile(file);
      });
      input.click();
    });
  }

  if (controls.audioReactiveToggle) {
    controls.audioReactiveToggle.addEventListener("change", () => {
      if (controls.audioReactiveToggle.checked) startAudioMeterLoop();
      queueRender();
    });
  }
}

function syncBlockModeUI() {
  if (!controls.blockModeToggle) return;
  const on = Boolean(state.blockMode);
  controls.blockModeToggle.checked = on;
  if (controls.blockTextInput) {
    controls.blockTextInput.hidden = !on;
    // Keep textarea content in sync if state changed externally (preset load).
    if (on && controls.blockTextInput.value !== state.blockText) {
      controls.blockTextInput.value = state.blockText;
    }
  }
  if (controls.blockModeHint) controls.blockModeHint.hidden = !on;
  if (controls.textInput) controls.textInput.hidden = on;
}

function syncToggleButtons() {
  setTogglePressed(controls.meshToggle, state.toggles.mesh);
  setTogglePressed(controls.letterEditToggle, state.toggles.letters);
  setTogglePressed(controls.meshEditToggle, state.toggles.meshEdit);
  setTogglePressed(controls.threeEditToggle, state.toggles.threeEdit);
  stage.classList.toggle("cell-editing", state.toggles.meshEdit);
  stage.classList.toggle("letter-editing", state.toggles.letters);
  stage.classList.toggle("three-editing", state.toggles.threeEdit);
  setTogglePressed(controls.brushToggle, state.toggles.brush);
  setTogglePressed(controls.pinToggle, state.toggles.pins);
  setTogglePressed(controls.glyphPointToggle, state.toggles.glyphPoints);
  stage.classList.toggle("brush-editing", state.toggles.brush);
  stage.classList.toggle("pin-editing", state.toggles.pins);
  stage.classList.toggle("point-editing", state.toggles.glyphPoints);
  setTogglePressed(controls.ghostToggle, state.toggles.ghost);
  setTogglePressed(controls.trailToggle, state.toggles.trail);
  stage.classList.toggle("letters-only", controls.lettersOnlyToggle.checked);
  stage.classList.toggle("no-stage-grid", Boolean(controls.stageGridToggle && !controls.stageGridToggle.checked));
  stage.classList.toggle("graphic-drawing", Boolean(controls.graphicDrawToggle?.checked));
}

function setRightPanelTab(tab = activeRightPanel) {
  activeRightPanel = tab;
  document.querySelectorAll("[data-panel-tab]").forEach((button) => {
    const isActive = button.dataset.panelTab === tab;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", isActive ? "true" : "false");
  });
  document.querySelectorAll("[data-panel-group]").forEach((section) => {
    section.hidden = section.dataset.panelGroup !== tab;
  });
}

function clearBackgroundElements() {
  controls.lettersOnlyToggle.checked = true;
  controls.transparentToggle.checked = true;
  if (controls.stageGridToggle) controls.stageGridToggle.checked = false;
  if (controls.stageShardsToggle) controls.stageShardsToggle.checked = false;
  controls.layoutMode.value = "free";
  controls.impulseMode.value = "off";
  controls.graphicMode.value = "off";
  controls.graphicDrawToggle.checked = false;
  ["overlayDensity", "lineWork", "plasticShine"].forEach((id) => setRange(id, 0));
  graphicRangeIds.forEach((id) => setRange(id, defaultFx[id] ?? controls[id].defaultValue ?? 0));
  ["impulseField", "impulseBit", "impulseSparks", "impulseJump", "impulseDebris", "impulseTopo", "impulseBoot", "impulseRays", "impulseRings", "impulseTicks"].forEach((id) => setRange(id, 0));
  fxToggleIds.forEach((id) => {
    controls[id].checked = false;
  });
  state.toggles.mesh = false;
  state.toggles.letters = false;
  state.toggles.meshEdit = false;
  state.toggles.threeEdit = false;
  state.toggles.brush = false;
  state.toggles.pins = false;
  state.toggles.glyphPoints = false;
  state.toggles.ghost = false;
  state.toggles.trail = false;
  state.graphicStrokes = [];
  setRightPanelTab("graphics");
  syncGraphicPresetButtons("clean");
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  setStatus("background cleared: letters only");
  queueRender();
}

function resetThreeEdit() {
  controls.threeMode.value = "none";
  ["threeDepth", "threeBend", "threeSkew", "threeRotateX", "threeRotateY", "threeRotateZ", "threeExtrude", "threeRelief"].forEach((id) => {
    setRange(id, 0);
  });
  setRange("threeZoom", 100);
  setRange("threePerspective", 52);
  setRange("threeLight", 52);
  state.toggles.threeEdit = false;
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  setStatus("3D reset to flat surface");
  queueRender();
}

function applyElectricChargePreset() {
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  controls.electricMode.value = "full";
  controls.threeMode.value = "electric";
  controls.layoutMode.value = "pcb";
  controls.textureMode.value = "pcb";
  controls.filterMode.value = "bloom";
  controls.strokeMode.value = "tube";
  controls.strokeAlign.value = "outside";
  controls.fillMode.value = "scan";
  setRange("electricVoltage", 112);
  setRange("electricCurrent", 96);
  setRange("electricFrequency", 10.5);
  setRange("electricStatic", 72);
  setRange("electricArcs", 8);
  setRange("electricTraces", 94);
  setRange("electricNeon", 84);
  setRange("electricOverload", 46);
  setRange("threeDepth", Math.max(num("threeDepth"), 90));
  setRange("threeBend", Math.max(num("threeBend"), 70));
  setRange("threeSkew", Math.max(num("threeSkew"), 42));
  setRange("threeRotateX", Math.max(num("threeRotateX"), 8));
  setRange("threeRotateY", Math.max(num("threeRotateY"), 18));
  setRange("threeZoom", Math.max(num("threeZoom"), 108));
  setRange("threePerspective", 46);
  setRange("threeExtrude", Math.max(num("threeExtrude"), 72));
  setRange("threeRelief", Math.max(num("threeRelief"), 34));
  setRange("threeLight", Math.max(num("threeLight"), 88));
  setRange("overlayDensity", Math.max(num("overlayDensity"), 32));
  setRange("lineWork", Math.max(num("lineWork"), 68));
  setRange("glow", Math.max(num("glow"), 18));
  setRange("textureAmount", Math.max(num("textureAmount"), 70));
  setRange("filterAmount", Math.max(num("filterAmount"), 68));
  setRange("filterBlur", Math.max(num("filterBlur"), 6));
  setRange("filterContrast", Math.max(num("filterContrast"), 124));
  setRange("filterFeedback", Math.max(num("filterFeedback"), 22));
  controls.techBoxesToggle.checked = true;
  controls.registrationToggle.checked = true;
  state.toggles.trail = true;
  state.toggles.ghost = true;
  setRightPanelTab("scene");
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  setStatus("electric charge loaded");
  queueRender();
}

function applyImpulseMonoPreset() {
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  controls.impulseMode.value = "full";
  controls.filterMode.value = "none";
  controls.textureMode.value = "toner";
  controls.fillMode.value = "solid";
  controls.strokeMode.value = "solid";
  controls.strokeAlign.value = "outside";
  controls.layoutMode.value = "free";
  controls.fillColor.value = "#ffffff";
  controls.strokeColor.value = "#ffffff";
  controls.meshColor.value = "#ffffff";
  controls.shadowColor.value = "#000000";
  controls.backgroundColor.value = "#000000";
  setRange("fillAlpha", 100);
  setRange("strokeWidth", Math.max(num("strokeWidth"), 3));
  setRange("roughen", Math.max(num("roughen"), 18));
  setRange("textureAmount", Math.max(num("textureAmount"), 24));
  setRange("impulseField", 112);
  setRange("impulseBend", 84);
  setRange("impulseBit", 104);
  setRange("impulseSparks", 78);
  setRange("impulseJump", 88);
  setRange("impulseDebris", 72);
  setRange("impulseTopo", 88);
  setRange("impulseBoot", 66);
  setRange("impulseReadability", 82);
  setRange("impulseRays", 72);
  setRange("impulseRings", 42);
  setRange("impulseTicks", 78);
  setRange("motionPosterize", Math.max(num("motionPosterize"), 10));
  setRange("motionScan", Math.max(num("motionScan"), 78));
  setRange("motionNoise", Math.max(num("motionNoise"), 54));
  setRange("motionFps", Math.max(num("motionFps"), 30));
  controls.motionSmoothToggle.checked = true;
  state.motion.preset = "impulsejump";
  state.toggles.mesh = false;
  state.toggles.trail = false;
  state.toggles.ghost = false;
  setRightPanelTab("scene");
  syncMotionButtons();
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  setStatus("impulse map loaded");
  queueRender();
}

function applyReadableBlastPreset() {
  controls.readableBlastToggle.checked = true;
  controls.readableBlastMode.value = "storm";
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  controls.audioReactiveToggle.checked = true;
  startAudioMeterLoop();

  controls.fillMode.value = "solid";
  controls.strokeMode.value = "solid";
  controls.strokeAlign.value = "outside";
  controls.textureMode.value = "toner";
  controls.filterMode.value = "none";
  controls.layoutMode.value = "free";
  controls.impulseMode.value = "full";
  controls.electricMode.value = "full";
  controls.fillColor.value = "#ffffff";
  controls.strokeColor.value = "#ffffff";
  controls.meshColor.value = "#ffffff";
  controls.backgroundColor.value = "#000000";

  [
    ["wave", 12],
    ["twist", 10],
    ["shear", 8],
    ["pinch", 8],
    ["jitter", 4],
    ["trail", 12],
    ["depth", 14],
    ["arc", 0],
    ["bulge", 10],
    ["perspective", 0],
    ["slice", 8],
    ["spin", 0],
    ["ripple", 8],
    ["blockShift", 6],
    ["fisheye", 0],
    ["vectorPull", 0],
    ["orbitWarp", 0],
    ["tunnelWarp", 0],
    ["fanWarp", 0],
    ["threeDepth", 0],
    ["threeBend", 0],
    ["threeSkew", 0],
    ["threeRotateX", 0],
    ["threeRotateY", 0],
    ["threeRotateZ", 0],
    ["inlineCut", 0],
    ["holePunch", 0],
    ["pixelate", 1],
    ["strokeBreak", 0],
    ["dotDropout", 0],
    ["dotJitter", 0],
  ].forEach(([id, value]) => setRange(id, value));

  setRange("fillAlpha", 100);
  setRange("strokeWidth", Math.max(3, Math.min(num("strokeWidth"), 7)));
  setRange("roughen", 0);
  setRange("textureAmount", 0);
  setRange("glow", Math.max(num("glow"), 18));
  setRange("overlayDensity", Math.max(num("overlayDensity"), 74));
  setRange("lineWork", Math.max(num("lineWork"), 112));
  setRange("electricVoltage", 112);
  setRange("electricCurrent", 98);
  setRange("electricFrequency", 10.5);
  setRange("electricStatic", 76);
  setRange("electricArcs", 10);
  setRange("electricTraces", 106);
  setRange("electricNeon", 72);
  setRange("electricOverload", 76);
  setRange("impulseField", 118);
  setRange("impulseBend", 80);
  setRange("impulseBit", 84);
  setRange("impulseSparks", 100);
  setRange("impulseJump", 54);
  setRange("impulseDebris", 92);
  setRange("impulseTopo", 94);
  setRange("impulseBoot", 42);
  setRange("impulseReadability", 96);
  setRange("impulseRays", 86);
  setRange("impulseRings", 64);
  setRange("impulseTicks", 98);
  setRange("audioBeatDepth", 80);
  setRange("audioCellAmount", 18);
  setRange("audioContourAmount", 165);
  setRange("readableTextLock", 90);
  setRange("readableBlastAmount", 165);
  setRange("readableBlastAudio", 190);
  setRange("readableBlastDensity", 150);
  controls.techBoxesToggle.checked = true;
  controls.codeLinesToggle.checked = true;
  controls.registrationToggle.checked = true;
  state.motion.preset = "current";
  state.toggles.mesh = false;
  state.toggles.trail = false;
  state.toggles.ghost = false;
  setRightPanelTab("motion");
  syncMotionButtons();
  syncToggleButtons();
  updateOutputs();
  tintCache.clear();
  setStatus("readable blast loaded");
  queueRender();
}

function syncMotionButtons() {
  buttons.motionPlay.classList.toggle("primary", !state.motion.playing);
  buttons.motionPlay.textContent = state.motion.playing ? "Pause" : "Play";
  document.querySelectorAll("[data-motion]").forEach((button) => {
    button.classList.toggle("active", button.dataset.motion === state.motion.preset);
  });
  syncMorphSlotsUI();
}

function updatePerformanceReadout(ms, settings = {}) {
  if (!controls.performanceReadout) return;
  const now = performance.now();
  if (now - lastPerformanceUiUpdate < 260) return;
  lastPerformanceUiUpdate = now;
  const rounded = Math.max(0, Math.round(ms || 0));
  const label = settings.motionAutoQuality && (state.motion.playing || audioEngine.state.playing) ? "auto" : settings.motionQuality || "static";
  controls.performanceReadout.textContent = `frame ${rounded} ms · ${label}`;
  controls.performanceReadout.classList.toggle("hot", rounded > 42);
}

function updateMotionLane(name, value, label) {
  const lane = document.querySelector(`.motion-lane[data-lane="${name}"]`);
  if (!lane) return;
  const normalized = Math.min(100, Math.max(0, Math.round(clamp01(value) * 100)));
  lane.style.setProperty("--lane-value", `${normalized}%`);
  const readout = lane.querySelector("b");
  if (readout) readout.textContent = label;
}

function updateMotionTrack(settings = baseSettings()) {
  const duration = Math.max(0.1, settings.motionDuration);
  const clampedTime = Math.min(duration, Math.max(0, state.motion.time));
  const readout = document.querySelector("#motionTimeReadout");
  if (!isScrubbingMotion && controls.motionTimeSlider) {
    controls.motionTimeSlider.value = Math.round((clampedTime / duration) * 1000);
  }
  if (readout) readout.textContent = `${clampedTime.toFixed(2)}s`;

  [
    ["#keyframeMarkerA", state.keyframes.a],
    ["#keyframeMarkerB", state.keyframes.b],
  ].forEach(([selector, frame], index) => {
    const marker = document.querySelector(selector);
    if (!marker) return;
    const time = frame ? frame.motionTime || (index ? duration : 0) : index ? duration : 0;
    marker.style.left = `${Math.min(100, Math.max(0, (time / duration) * 100))}%`;
    marker.classList.toggle("muted", !frame);
  });

  const wavePower = Math.max(Math.abs(settings.wave || 0), Math.abs(settings.motionWave || 0), Math.abs(settings.ripple || 0) * 0.75) / 180;
  const twistPower = Math.max(Math.abs(settings.twist || 0), Math.abs(settings.motionTwist || 0), Math.abs(settings.spin || 0), Math.abs(settings.motionRotate || 0) * 0.72) / 220;
  const graphicPower = Math.max(settings.graphicDensity || 0, settings.lineWork || 0, settings.overlayDensity || 0, settings.impulseField || 0, settings.electricTraces || 0, (settings.cameraMotionPower || 0) * 220) / 220;
  const photoPower = settings.photoMode
    ? Math.max(settings.photoWarp || 0, settings.photoGlitch || 0, settings.photoChannelShift || 0, Math.abs(settings.photoRotate || 0) * 0.45) / 120
    : 0;
  const textPower = Math.max(settings.layerTextOpacity || 0, settings.fillAlpha || 0, settings.strokeWidth * 6 || 0) / 120;
  const fxPower = Math.max(settings.filterAmount || 0, settings.textureAmount || 0, settings.electricVoltage || 0, settings.impulseBit || 0, (settings.cameraMotionPower || 0) * 180) / 160;
  const audioPower = Math.max(settings.audioShock || 0, settings.audioBrushPower || 0, settings.audioOutlinePulse || 0, settings.audioDropScenePower || 0, settings.audioRiverPower || 0);
  const zoomPower = Math.max(Math.abs((settings.motionScale || 1) - 1) * 1.8, Math.abs(settings.motionZoom || 0) / 160, Math.abs((settings.threeZoom || 100) - 100) / 130);
  updateMotionLane("wave", wavePower, `${Math.round(Math.max(Math.abs(settings.wave || 0), Math.abs(settings.motionWave || 0)))}`);
  updateMotionLane("twist", twistPower, `${Math.round(Math.max(Math.abs(settings.twist || 0), Math.abs(settings.motionTwist || 0)))}`);
  updateMotionLane("graphic", graphicPower, `${Math.round(Math.max(settings.graphicDensity || 0, settings.lineWork || 0, settings.impulseField || 0))}`);
  updateMotionLane("photo", photoPower, settings.photoMode ? `${Math.round(clamp01(photoPower) * 100)}%` : "off");
  updateMotionLane("text", textPower, `${Math.round(settings.layerTextOpacity || 0)}%`);
  updateMotionLane("fx", fxPower, `${Math.round(clamp01(fxPower) * 100)}%`);
  updateMotionLane("audio", audioPower, `${Math.round(clamp01(audioPower) * 100)}%`);
  updateMotionLane("zoom", zoomPower, `${Math.round((settings.motionScale || 1) * 100)}%`);
}

function stopMotion() {
  state.motion.playing = false;
  state.motion.lastFrame = 0;
  state.motion.lastRender = 0;
  if (state.motion.raf) {
    cancelAnimationFrame(state.motion.raf);
    state.motion.raf = 0;
  }
  if (state.motion.timer) {
    clearInterval(state.motion.timer);
    state.motion.timer = 0;
  }
  syncMotionButtons();
  queueRender();
}

function motionFrame(now) {
  if (!state.motion.playing) return;
  if (!state.motion.lastFrame) state.motion.lastFrame = now;
  const delta = Math.min(0.05, (now - state.motion.lastFrame) / 1000);
  state.motion.lastFrame = now;
  const speed = num("motionSpeed") / 100;
  const duration = Math.max(0.1, num("motionDuration"));
  state.motion.time += delta * speed;
  if (controls.motionLoop.checked) {
    state.motion.time %= duration;
  } else if (state.motion.time >= duration) {
    state.motion.time = duration;
    stopMotion();
    return;
  }
  const autoQuality = Boolean(controls.motionAutoQualityToggle?.checked);
  let quality = controls.motionQuality.value;
  if (autoQuality && lastRenderCost > 46) {
    quality = "performance";
  } else if (autoQuality && lastRenderCost > 32 && quality === "full") {
    quality = "balanced";
  }
  let fpsCap = quality === "performance" ? (controls.motionSmoothToggle.checked ? 30 : 18) : quality === "balanced" ? 36 : 60;
  if (autoQuality && lastRenderCost > 60) fpsCap = Math.min(fpsCap, 14);
  else if (autoQuality && lastRenderCost > 44) fpsCap = Math.min(fpsCap, 20);
  const fps = Math.max(8, Math.min(fpsCap, num("motionFps") || 18));
  const interval = 1000 / fps;
  if (!state.motion.lastRender || now - state.motion.lastRender >= interval) {
    state.motion.lastRender = now;
    queueRender();
  }
  state.motion.raf = requestAnimationFrame(motionFrame);
}

function toggleMotion() {
  state.motion.playing = !state.motion.playing;
  if (state.motion.playing) {
    state.motion.lastFrame = performance.now();
    state.motion.lastRender = 0;
    state.motion.raf = requestAnimationFrame(motionFrame);
  } else {
    stopMotion();
  }
  syncMotionButtons();
}

function stagePointer(event) {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  return {
    x,
    y,
    u: clamp01(x / rect.width),
    v: clamp01(y / rect.height),
  };
}

function addBrushStroke(point, previous) {
  const mode = controls.brushMode.value;
  const size = num("brushSize");
  const strength = num("brushStrength");

  if (mode === "erase") {
    const radius = Math.max(0.015, size / 100);
    state.brushStrokes = state.brushStrokes.filter((stroke) => uvDistance(point, stroke) > radius);
    return;
  }

  state.brushStrokes.push({
    u: point.u,
    v: point.v,
    dx: previous ? point.x - previous.x : 0,
    dy: previous ? point.y - previous.y : 0,
    size,
    strength,
    mode,
  });

  if (state.brushStrokes.length > 520) {
    state.brushStrokes.splice(0, state.brushStrokes.length - 520);
  }
}

function graphicPointDistance(point, strokePoint) {
  const aspect = Math.max(0.35, canvas.clientWidth / Math.max(1, canvas.clientHeight));
  return Math.hypot((point.u - strokePoint.u) * aspect, point.v - strokePoint.v);
}

function eraseGraphicStrokes(point) {
  const radius = Math.max(0.018, (num("graphicNodeSize") + num("graphicLineWeight") * 2) / 360);
  state.graphicStrokes = state.graphicStrokes.filter((stroke) => {
    const points = stroke.points || [];
    return !points.some((strokePoint) => graphicPointDistance(point, strokePoint) < radius);
  });
}

function beginGraphicStroke(point) {
  const mode = controls.graphicBrushMode.value;
  if (mode === "erase") {
    eraseGraphicStrokes(point);
    return null;
  }
  const stroke = {
    mode,
    flashStyle: controls.flashStyle?.value || "retro",
    color: controls.graphicColor.value,
    weight: num("graphicLineWeight"),
    nodeSize: num("graphicNodeSize"),
    jitter: num("graphicJitter"),
    dash: num("graphicDash"),
    size: Number(controls.flashSize?.value || num("graphicLength") * 0.5),
    rays: Number(controls.flashRays?.value || 9),
    trail: Number(controls.flashTrail?.value || num("graphicDash")),
    entropy: Number(controls.flashEntropy?.value || 38) / 100,
    seed: Math.round(performance.now() % 100000),
    points: [{ u: point.u, v: point.v }],
  };
  state.graphicStrokes.push(stroke);
  if (state.graphicStrokes.length > 180) {
    state.graphicStrokes.splice(0, state.graphicStrokes.length - 180);
  }
  return stroke;
}

function bakeAudioBrushStrokes() {
  const bands = lastAudioBands || {};
  const amount = Math.max(0.2, Number(controls.audioBrushAmount?.value || 115) / 100);
  const mode = controls.audioBrushMode?.value || controls.graphicBrushMode?.value || "impulse";
  const multi = bands.multi?.length ? bands.multi.slice(0, 8) : [bands.bass || 0, bands.kick || 0, bands.mid || 0, bands.snare || 0, bands.treble || 0, bands.hat || 0, bands.onset || 0, bands.drop || 0];
  const power = clamp01(Math.max(bands.kick || 0, bands.snare || 0, bands.hat || 0, bands.drop || 0, bands.level || 0, 0.18) * amount);
  const count = Math.round(3 + power * 10);
  const brushMode = mode === "dust" ? "orbitdust" : mode === "stars" ? "star" : mode === "scanner" ? "scanline" : controls.graphicBrushMode?.value || "lightning";
  const created = [];
  for (let i = 0; i < count; i += 1) {
    const band = clamp01(multi[i % multi.length] || power);
    const y = clamp01(0.18 + smoothNoise(2400 + i * 9) * 0.64 + (band - 0.4) * 0.1);
    const x0 = clamp01(0.08 + smoothNoise(2500 + i * 7) * 0.18);
    const x1 = clamp01(0.68 + smoothNoise(2600 + i * 11) * 0.24);
    const steps = 4 + Math.round(4 + band * 10);
    const points = [];
    for (let p = 0; p < steps; p += 1) {
      const t = p / Math.max(1, steps - 1);
      points.push({
        u: clamp01(lerpValue(x0, x1, t) + (smoothNoise(2700 + i * 31 + p * 5) - 0.5) * 0.06 * amount),
        v: clamp01(y + (smoothNoise(2800 + i * 17 + p * 3) - 0.5) * (0.06 + band * 0.1) * amount),
      });
    }
    created.push({
      mode: brushMode,
      color: controls.graphicColor?.value || "#f2f2ec",
      weight: Math.max(1, num("graphicLineWeight") * (0.8 + band * 0.7)),
      nodeSize: Math.max(2, num("graphicNodeSize") * (0.7 + band * 0.9)),
      jitter: Math.max(num("graphicJitter"), 24 + band * 80),
      dash: Math.max(num("graphicDash"), 20 + band * 80),
      seed: Math.round(performance.now() % 100000) + i * 37,
      points,
    });
  }
  if (!created.length) return;
  state.graphicStrokes.push(...created);
  if (state.graphicStrokes.length > 180) {
    state.graphicStrokes.splice(0, state.graphicStrokes.length - 180);
  }
  controls.graphicMode.value = controls.graphicMode.value === "off" ? "retro-signal" : controls.graphicMode.value;
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  setRightPanelTab("graphics");
  syncToggleButtons();
  queueRender();
  setStatus(`audio brush baked: ${created.length}`);
}

function flashBounds(settings = activeSettings()) {
  const width = Math.max(1, canvas.clientWidth || 1280);
  const height = Math.max(1, canvas.clientHeight || 720);
  return {
    width,
    height,
    bounds: retroBounds(settings, width, height),
  };
}

function flashPointForPlacement(index, count, placement, spread, seed, settings) {
  const { width, height, bounds } = flashBounds(settings);
  const n = (salt) => smoothNoise(seed + index * 41.7 + salt);
  const jitter = spread / 100;
  let x = bounds.cx;
  let y = bounds.cy;

  if (placement === "field") {
    x = width * (0.06 + n(1) * 0.88);
    y = height * (0.08 + n(2) * 0.84);
  } else if (placement === "diagonal") {
    const t = count <= 1 ? 0.5 : index / (count - 1);
    x = lerpValue(width * 0.08, width * 0.92, t) + (n(3) - 0.5) * width * 0.18 * jitter;
    y = lerpValue(height * 0.78, height * 0.18, t) + (n(4) - 0.5) * height * 0.24 * jitter;
  } else if (placement === "corners") {
    const corners = [
      [bounds.minX, bounds.minY],
      [bounds.maxX, bounds.minY],
      [bounds.maxX, bounds.maxY],
      [bounds.minX, bounds.maxY],
    ];
    const [cx, cy] = corners[index % corners.length];
    x = cx + (n(5) - 0.5) * bounds.w * 0.22 * (0.35 + jitter);
    y = cy + (n(6) - 0.5) * bounds.h * 0.22 * (0.35 + jitter);
  } else if (placement === "centerline") {
    const t = count <= 1 ? 0.5 : index / (count - 1);
    x = lerpValue(bounds.minX, bounds.maxX, t) + (n(7) - 0.5) * bounds.w * 0.16 * jitter;
    y = bounds.cy + (n(8) - 0.5) * bounds.h * 0.42 * (0.25 + jitter);
  } else {
    const side = index % 4;
    const t = n(9);
    if (side === 0) {
      x = lerpValue(bounds.minX, bounds.maxX, t);
      y = bounds.minY - bounds.h * 0.08;
    } else if (side === 1) {
      x = bounds.maxX + bounds.w * 0.07;
      y = lerpValue(bounds.minY, bounds.maxY, t);
    } else if (side === 2) {
      x = lerpValue(bounds.maxX, bounds.minX, t);
      y = bounds.maxY + bounds.h * 0.08;
    } else {
      x = bounds.minX - bounds.w * 0.07;
      y = lerpValue(bounds.maxY, bounds.minY, t);
    }
    x += (n(10) - 0.5) * bounds.w * 0.18 * jitter;
    y += (n(11) - 0.5) * bounds.h * 0.18 * jitter;
  }

  return {
    u: clamp01(x / width),
    v: clamp01(y / height),
  };
}

function applyFlashGraphicStyle(style) {
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  if (controls.graphicMode.value === "off") {
    controls.graphicMode.value = style === "security" || style === "scanner" ? "retro-terminal" : style === "dust" ? "retro-snow" : style === "electric" ? "retro-comet" : "retro-signal";
  }
  if (style === "electric") {
    controls.electricMode.value = controls.electricMode.value === "off" ? "corona" : controls.electricMode.value;
    setRange("electricVoltage", Math.max(num("electricVoltage"), 84));
    setRange("electricArcs", Math.max(num("electricArcs"), 7));
  } else if (style === "security") {
    controls.strokeMode.value = controls.strokeMode.value === "solid" ? "edgedots" : controls.strokeMode.value;
    controls.strokeAlign.value = "outside";
    setRange("edgeDotSize", Math.max(num("edgeDotSize"), 14));
    setRange("edgeClump", Math.max(num("edgeClump"), 58));
  } else if (style === "scanner") {
    controls.filterMode.value = controls.filterMode.value === "none" ? "lcd" : controls.filterMode.value;
    setRange("lineWork", Math.max(num("lineWork"), 52));
  }
}

function createFlashStroke(index, count, options = {}) {
  const settings = activeSettings();
  const style = options.style || controls.flashStyle?.value || "retro";
  const placement = options.placement || controls.flashPlacement?.value || "around";
  const seed = options.seed + index * 97;
  const entropy = Math.max(0, Number(controls.flashEntropy?.value || 38) / 100);
  const baseSize = Math.max(8, Number(controls.flashSize?.value || 48));
  const spread = Math.max(0, Number(controls.flashSpread?.value || 54));
  const point = flashPointForPlacement(index, count, placement, spread, seed, settings);
  const pulse = 0.68 + smoothNoise(seed + 15) * 0.82;
  const styleWeight = style === "scanner" ? 0.68 : style === "security" ? 1.15 : style === "electric" ? 0.92 : 1;
  const styleNode = style === "security" ? 1.35 : style === "dust" ? 0.82 : 1;
  return {
    mode: "flashburst",
    flashStyle: style,
    color: controls.graphicColor?.value || "#f2f2ec",
    weight: Math.max(1, num("graphicLineWeight") * styleWeight * (0.82 + smoothNoise(seed + 17) * 0.56)),
    nodeSize: Math.max(1, num("graphicNodeSize") * styleNode * (0.7 + smoothNoise(seed + 19) * 0.9)),
    jitter: Math.max(num("graphicJitter"), 20 + entropy * 98),
    dash: Math.max(num("graphicDash"), 12 + Number(controls.flashTrail?.value || 34) * 0.7),
    size: baseSize * pulse,
    rays: Math.max(3, Math.round(Number(controls.flashRays?.value || 9) * (0.75 + smoothNoise(seed + 21) * 0.75))),
    trail: Number(controls.flashTrail?.value || 34) * (0.55 + smoothNoise(seed + 23) * 1.1),
    entropy,
    seed,
    points: [point],
  };
}

function generateGraphicFlashes({ replace = true } = {}) {
  const count = Math.max(1, Math.min(80, Math.round(Number(controls.flashCount?.value || 18))));
  const style = controls.flashStyle?.value || "retro";
  const placement = controls.flashPlacement?.value || "around";
  const seed = Math.round(performance.now() % 1000000) + Math.round(Math.random() * 100000);
  const created = [];
  for (let i = 0; i < count; i += 1) {
    created.push(createFlashStroke(i, count, { style, placement, seed }));
  }
  if (replace) state.graphicStrokes = state.graphicStrokes.filter((stroke) => stroke.mode !== "flashburst");
  state.graphicStrokes.push(...created);
  if (state.graphicStrokes.length > 260) {
    state.graphicStrokes.splice(0, state.graphicStrokes.length - 260);
  }
  applyFlashGraphicStyle(style);
  setRightPanelTab("graphics");
  syncGraphicTabs("flashes");
  syncToggleButtons();
  updateOutputs();
  graphicLayerCache.clear();
  queueRender();
  setStatus(`${replace ? "generated" : "added"} flashes: ${created.length}`);
}

function createLibraryGraphicStroke(mode, points, seed, options = {}) {
  return {
    mode,
    flashStyle: options.flashStyle || "retro",
    color: options.color || controls.graphicColor?.value || "#f2f2ec",
    weight: options.weight ?? Math.max(1, num("graphicLineWeight")),
    nodeSize: options.nodeSize ?? Math.max(2, num("graphicNodeSize")),
    jitter: options.jitter ?? Math.max(16, num("graphicJitter")),
    dash: options.dash ?? Math.max(10, num("graphicDash")),
    size: options.size ?? Math.max(18, num("graphicLength") * 0.38),
    rays: options.rays ?? 9,
    trail: options.trail ?? Math.max(20, num("graphicDash")),
    entropy: options.entropy ?? 0.38,
    seed,
    points: points.map((point) => ({ u: clamp01(point.u), v: clamp01(point.v) })),
  };
}

function applyGraphicLibraryPack(pack) {
  if (pack === "clear") {
    state.graphicStrokes = [];
    graphicLayerCache.clear();
    queueRender();
    setStatus("graphics library cleared");
    return;
  }
  const seed = Math.round(performance.now() % 1000000) + Math.round(Math.random() * 10000);
  const created = [];
  controls.lettersOnlyToggle.checked = false;
  controls.transparentToggle.checked = false;
  if (controls.graphicMode.value === "off") controls.graphicMode.value = "retro-signal";

  if (pack === "circuit") {
    controls.graphicMode.value = "retro-terminal";
    setRangeSoft("graphicDensity", Math.max(62, num("graphicDensity")));
    setRangeSoft("graphicDash", Math.max(28, num("graphicDash")));
    for (let row = 0; row < 7; row += 1) {
      const y = 0.18 + row * 0.105 + (smoothNoise(seed + row * 3.1) - 0.5) * 0.035;
      const x0 = 0.08 + smoothNoise(seed + row * 5.7) * 0.1;
      const x1 = 0.82 + smoothNoise(seed + row * 9.2) * 0.1;
      const mid = 0.28 + smoothNoise(seed + row * 11.4) * 0.38;
      const jog = (smoothNoise(seed + row * 15.1) - 0.5) * 0.18;
      created.push(createLibraryGraphicStroke("node", [
        { u: x0, v: y },
        { u: mid, v: y },
        { u: mid, v: y + jog },
        { u: x1, v: y + jog },
      ], seed + row * 31, { weight: 1.2 + (row % 3) * 0.45, nodeSize: 4 + (row % 4), dash: 22 + row * 4, jitter: 22 }));
    }
  } else if (pack === "sparkfield") {
    controls.graphicMode.value = "retro-bursts";
    setRangeSoft("graphicDensity", Math.max(72, num("graphicDensity")));
    for (let i = 0; i < 18; i += 1) {
      const x = 0.07 + smoothNoise(seed + i * 5.2) * 0.86;
      const y = 0.1 + smoothNoise(seed + i * 7.4) * 0.8;
      created.push(createLibraryGraphicStroke("flashburst", [{ u: x, v: y }], seed + i * 47, {
        flashStyle: i % 3 === 0 ? "electric" : "retro",
        weight: 1 + smoothNoise(seed + i) * 1.4,
        nodeSize: 2 + smoothNoise(seed + i * 4) * 5,
        size: 16 + smoothNoise(seed + i * 6) * 54,
        rays: 5 + (i % 8),
        trail: 20 + smoothNoise(seed + i * 8) * 70,
        jitter: 30 + smoothNoise(seed + i * 10) * 70,
      }));
    }
  } else if (pack === "scanner") {
    controls.graphicMode.value = "retro-bands";
    setRangeSoft("graphicDensity", Math.max(82, num("graphicDensity")));
    setRangeSoft("graphicDash", Math.max(58, num("graphicDash")));
    for (let row = 0; row < 11; row += 1) {
      const y = 0.12 + row * 0.075;
      const points = [];
      for (let col = 0; col < 10; col += 1) {
        points.push({
          u: 0.08 + col * 0.09 + (smoothNoise(seed + row * 20 + col * 4) - 0.5) * 0.018,
          v: y + (smoothNoise(seed + row * 13 + col * 7) - 0.5) * 0.035,
        });
      }
      created.push(createLibraryGraphicStroke("scanline", points, seed + row * 53, { weight: 1, nodeSize: 2, dash: 66, jitter: 34 }));
    }
  } else if (pack === "starburst") {
    controls.graphicMode.value = "retro-comet";
    for (let i = 0; i < 9; i += 1) {
      const t = i / 8;
      const x = 0.13 + t * 0.74 + (smoothNoise(seed + i * 4) - 0.5) * 0.09;
      const y = 0.68 - t * 0.4 + (smoothNoise(seed + i * 9) - 0.5) * 0.13;
      created.push(createLibraryGraphicStroke("flashburst", [{ u: x, v: y }], seed + i * 61, {
        flashStyle: "scanner",
        weight: 1.1,
        nodeSize: 3 + i * 0.45,
        size: 28 + i * 7,
        rays: 8 + (i % 5),
        trail: 55 + i * 8,
        jitter: 48,
      }));
    }
  } else if (pack === "pixelrain") {
    controls.graphicMode.value = "retro-snow";
    setRangeSoft("graphicDensity", Math.max(88, num("graphicDensity")));
    for (let col = 0; col < 18; col += 1) {
      const points = [];
      const x = 0.04 + col * 0.054 + (smoothNoise(seed + col * 7) - 0.5) * 0.025;
      for (let row = 0; row < 9; row += 1) {
        if (smoothNoise(seed + col * 19 + row * 5) < 0.2) continue;
        points.push({ u: x, v: 0.08 + row * 0.095 + (smoothNoise(seed + row * 13) - 0.5) * 0.025 });
      }
      created.push(createLibraryGraphicStroke("packet", points, seed + col * 67, { weight: 1, nodeSize: 2 + (col % 5), dash: 30, jitter: 18 }));
    }
  }

  state.graphicStrokes.push(...created);
  if (state.graphicStrokes.length > 260) {
    state.graphicStrokes.splice(0, state.graphicStrokes.length - 260);
  }
  setLayerState("graphics", true, 100);
  setRightPanelTab("graphics");
  syncGraphicTabs("library");
  syncToggleButtons();
  updateOutputs();
  graphicLayerCache.clear();
  queueRender();
  setStatus(`graphic pack: ${pack} · ${created.length}`);
}

function clearGraphicFlashes() {
  const before = state.graphicStrokes.length;
  state.graphicStrokes = state.graphicStrokes.filter((stroke) => stroke.mode !== "flashburst");
  queueRender();
  setStatus(`flashes cleared: ${before - state.graphicStrokes.length}`);
}

function extendGraphicStroke(stroke, point) {
  if (controls.graphicBrushMode.value === "erase") {
    eraseGraphicStrokes(point);
    return;
  }
  if (!stroke) return;
  const last = stroke.points[stroke.points.length - 1];
  if (last && graphicPointDistance(point, last) < 0.006) return;
  stroke.points.push({ u: point.u, v: point.v });
  if (stroke.points.length > 260) {
    stroke.points.splice(0, stroke.points.length - 260);
  }
}

function addPin(point) {
  state.pins.push({
    u: point.u,
    v: point.v,
    radius: num("pinRadius"),
    strength: num("pinStrength"),
  });
  if (state.pins.length > 90) state.pins.shift();
}

function setupDragging() {
  let activeCorner = null;
  let activeCell = null;
  let cellDragStart = null;
  let activeBrush = false;
  let lastBrushPoint = null;
  let activeGlyphPoint = null;
  let glyphPointDragStart = null;
  let activeLetter = null;
  let letterDragStart = null;
  let activeThreeDrag = false;
  let threeDragStart = null;
  let activeGraphicStroke = null;
  let activePhotoDrag = null;

  document.querySelectorAll(".handle").forEach((handle) => {
    handle.addEventListener("pointerdown", (event) => {
      activeCorner = Number(handle.dataset.corner);
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", (event) => {
      if (activeCorner === null) return;
      const rect = stage.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      state.handles[activeCorner] = {
        x: Math.min(0.96, Math.max(0.04, x)),
        y: Math.min(0.94, Math.max(0.06, y)),
      };
      queueRender();
    });

    handle.addEventListener("pointerup", () => {
      activeCorner = null;
    });

    handle.addEventListener("pointercancel", () => {
      activeCorner = null;
    });
  });

  stage.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".handle")) return;
    const point = stagePointer(event);
    const settings = activeSettings();

    if (controls.graphicDrawToggle?.checked) {
      event.preventDefault();
      activeGraphicStroke = beginGraphicStroke(point);
      stage.setPointerCapture(event.pointerId);
      queueRender();
      return;
    }

    if (state.toggles.threeEdit) {
      activeThreeDrag = true;
      threeDragStart = {
        x: point.x,
        y: point.y,
        rotateX: num("threeRotateX"),
        rotateY: num("threeRotateY"),
        rotateZ: num("threeRotateZ"),
      };
      stage.setPointerCapture(event.pointerId);
      return;
    }

    if (state.toggles.letters) {
      const nearestLetter = nearestLetterAtPoint(point.x, point.y, settings);
      if (nearestLetter.distance < 44) {
        state.selectedLetter = nearestLetter.index;
        syncLetterStrip();
        syncLetterControls();
        activeLetter = nearestLetter.index;
        letterDragStart = {
          x: point.x,
          y: point.y,
          edit: getSelectedLetterEdit(),
        };
        stage.setPointerCapture(event.pointerId);
        queueRender();
        return;
      }
    }

    if (state.toggles.glyphPoints) {
      const nearestPoint = nearestGlyphPointAt(point.x, point.y, settings);
      if (nearestPoint.distance < 42) {
        state.selectedPoint = nearestPoint.id;
        syncGlyphPointControls();
        activeGlyphPoint = nearestPoint.id;
        glyphPointDragStart = {
          x: point.x,
          y: point.y,
          point: selectedGlyphPoint(),
        };
        stage.setPointerCapture(event.pointerId);
        queueRender();
        return;
      }
    }

    if (state.toggles.brush) {
      activeBrush = true;
      lastBrushPoint = point;
      addBrushStroke(point, null);
      stage.setPointerCapture(event.pointerId);
      queueRender();
      return;
    }

    if (state.toggles.pins) {
      addPin(point);
      stage.setPointerCapture(event.pointerId);
      queueRender();
      return;
    }

    const canDragPhoto = controls.photoModeToggle?.checked
      && photoImage
      && (activeRightPanel === "photo" || activeRightPanel === "layers")
      && !state.toggles.meshEdit
      && !state.toggles.letters
      && !state.toggles.glyphPoints
      && !state.toggles.brush
      && !state.toggles.pins
      && !controls.graphicDrawToggle?.checked;
    if (canDragPhoto) {
      event.preventDefault();
      activePhotoDrag = {
        x: point.x,
        y: point.y,
        photoX: num("photoX"),
        photoY: num("photoY"),
      };
      stage.setPointerCapture(event.pointerId);
      setStatus("drag photo on canvas");
      return;
    }

    if (!state.toggles.meshEdit) return;
    const nearest = nearestCellAtPoint(point.x, point.y, settings);
    if (!nearest) return;
    setSelectedCell(nearest.col, nearest.row);
    activeCell = { col: nearest.col, row: nearest.row };
    const edit = selectedCellEdit();
    cellDragStart = {
      x: point.x,
      y: point.y,
      edit,
    };
    stage.setPointerCapture(event.pointerId);
    queueRender();
  });

  stage.addEventListener("pointermove", (event) => {
    if (controls.graphicDrawToggle?.checked && (activeGraphicStroke || controls.graphicBrushMode.value === "erase")) {
      event.preventDefault();
      extendGraphicStroke(activeGraphicStroke, stagePointer(event));
      queueRender();
      return;
    }

    if (activeThreeDrag && threeDragStart) {
      const point = stagePointer(event);
      const dx = point.x - threeDragStart.x;
      const dy = point.y - threeDragStart.y;
      if (event.shiftKey) {
        controls.threeRotateZ.value = String(Math.round(Math.min(180, Math.max(-180, threeDragStart.rotateZ + dx * 0.42))));
      } else {
        controls.threeRotateY.value = String(Math.round(Math.min(180, Math.max(-180, threeDragStart.rotateY + dx * 0.42))));
        controls.threeRotateX.value = String(Math.round(Math.min(180, Math.max(-180, threeDragStart.rotateX - dy * 0.42))));
      }
      updateOutputs();
      queueRender();
      return;
    }

    if (activeBrush) {
      const point = stagePointer(event);
      addBrushStroke(point, lastBrushPoint);
      lastBrushPoint = point;
      queueRender();
      return;
    }

    if (activeGlyphPoint && glyphPointDragStart) {
      const point = stagePointer(event);
      const scaleX = offscreen.width / Math.max(1, canvas.clientWidth);
      const scaleY = offscreen.height / Math.max(1, canvas.clientHeight);
      controls.glyphPointX.value = Math.round(
        Math.min(140, Math.max(-140, glyphPointDragStart.point.x + (point.x - glyphPointDragStart.x) * scaleX * 0.75)),
      );
      controls.glyphPointY.value = Math.round(
        Math.min(140, Math.max(-140, glyphPointDragStart.point.y + (point.y - glyphPointDragStart.y) * scaleY * 0.75)),
      );
      setSelectedGlyphPointFromControls();
      syncGlyphPointControls();
      queueRender();
      return;
    }

    if (activeLetter !== null && letterDragStart) {
      const point = stagePointer(event);
      const scaleX = offscreen.width / Math.max(1, canvas.clientWidth);
      const scaleY = offscreen.height / Math.max(1, canvas.clientHeight);
      const edit = {
        ...letterDragStart.edit,
        x: Math.round(Math.min(160, Math.max(-160, letterDragStart.edit.x + (point.x - letterDragStart.x) * scaleX * 0.55))),
        y: Math.round(Math.min(130, Math.max(-130, letterDragStart.edit.y + (point.y - letterDragStart.y) * scaleY * 0.55))),
      };
      state.selectedLetter = activeLetter;
      if (isDefaultLetterEdit(edit)) {
        delete state.letterEdits[activeLetter];
      } else {
        state.letterEdits[activeLetter] = edit;
      }
      syncLetterStrip();
      syncLetterControls();
      queueRender();
      return;
    }

    if (activePhotoDrag) {
      const point = stagePointer(event);
      const clampControl = (id, value) => {
        const control = controls[id];
        const min = Number(control.min ?? -9999);
        const max = Number(control.max ?? 9999);
        return Math.min(max, Math.max(min, Math.round(value)));
      };
      controls.photoX.value = String(clampControl("photoX", activePhotoDrag.photoX + (point.x - activePhotoDrag.x)));
      controls.photoY.value = String(clampControl("photoY", activePhotoDrag.photoY + (point.y - activePhotoDrag.y)));
      clearPhotoLayerCache();
      updateOutputs();
      queueRender();
      return;
    }

    if (!activeCell || !cellDragStart) return;
    const { x, y } = stagePointer(event);
    const edit = {
      ...cellDragStart.edit,
      x: Math.round(Math.min(190, Math.max(-190, cellDragStart.edit.x + x - cellDragStart.x))),
      y: Math.round(Math.min(160, Math.max(-160, cellDragStart.edit.y + y - cellDragStart.y))),
    };
    state.selectedCell = activeCell;
    setSelectedCellEdit(edit);
    syncCellControls();
    queueRender();
  });

  stage.addEventListener("pointerup", () => {
    activeCell = null;
    cellDragStart = null;
    activeBrush = false;
    lastBrushPoint = null;
    activeGlyphPoint = null;
    glyphPointDragStart = null;
    activeLetter = null;
    letterDragStart = null;
    activeThreeDrag = false;
    threeDragStart = null;
    activeGraphicStroke = null;
    activePhotoDrag = null;
  });

  stage.addEventListener("pointercancel", () => {
    activeCell = null;
    cellDragStart = null;
    activeBrush = false;
    lastBrushPoint = null;
    activeGlyphPoint = null;
    glyphPointDragStart = null;
    activeLetter = null;
    letterDragStart = null;
    activeThreeDrag = false;
    threeDragStart = null;
    activeGraphicStroke = null;
    activePhotoDrag = null;
  });
}

function attachEvents() {
  document.querySelector("#rightPanelTabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-panel-tab]");
    if (!button) return;
    setRightPanelTab(button.dataset.panelTab);
  });

  document.querySelector("#graphicTabs")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-graphic-tab]");
    if (!button) return;
    syncGraphicTabs(button.dataset.graphicTab);
  });

  document.querySelector("#workflowBar")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-workflow-mode]");
    if (!button) return;
    withUndoToast(`Mode ${button.textContent.trim()}`, () => {
      applyWorkflowMode(button.dataset.workflowMode);
    });
  });

  Object.values(controls).forEach((control) => {
    if (!control || control === controls.fontUpload) return;
    control.addEventListener("input", () => {
      queueRender();
      scheduleUndoCapture();
      scheduleAutoSave();
    }, { passive: true });
    control.addEventListener("change", () => {
      queueRender();
      scheduleUndoCapture();
      scheduleAutoSave();
    }, { passive: true });
  });

  controls.fontUpload.addEventListener("change", async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      await loadFont(file);
    } catch (error) {
      setStatus("font load failed");
      console.error(error);
    }
  });

  controls.photoUpload?.addEventListener("change", (event) => {
    const [file] = event.target.files || [];
    loadPhotoFile(file);
  });

  [
    controls.photoModeToggle,
    controls.photoFit,
    controls.photoBlend,
    controls.photoPalette,
    controls.photoMaskShape,
    controls.photoKeyMode,
    controls.photoWarpMode,
    ...photoRangeIds.map((id) => controls[id]),
  ].forEach((control) => {
    control?.addEventListener("input", () => {
      clearPhotoLayerCache();
      if (control === controls.photoModeToggle && controls.photoModeToggle.checked && !photoImage) setStatus("photo mode: загрузи фото");
    });
    control?.addEventListener("change", () => {
      clearPhotoLayerCache();
      if (control === controls.photoModeToggle && controls.photoModeToggle.checked && !photoImage) setStatus("photo mode: загрузи фото");
    });
  });

  buttons.photoClear?.addEventListener("click", () => {
    withUndoToast("Photo", clearPhoto);
  });

  buttons.photoTextOff?.addEventListener("click", () => {
    withUndoToast("Hide text", () => {
      controls.textVisibleToggle.checked = false;
      controls.photoModeToggle.checked = true;
      syncToggleButtons();
      queueRender();
    });
  });

  buttons.photoOnly?.addEventListener("click", () => {
    withUndoToast("Only photo", applyPhotoOnlyMode);
  });

  document.querySelector("#photoPresetGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-photo-preset]");
    if (!button) return;
    withUndoToast(`Photo ${button.textContent.trim()}`, () => {
      applyPhotoPreset(button.dataset.photoPreset);
      setRightPanelTab("photo");
    });
  });

  buttons.googleFont.addEventListener("click", async () => {
    try {
      await loadGoogleFontFromInput();
    } catch (error) {
      setStatus("Google font unavailable");
      console.error(error);
    }
  });

  controls.googleFontInput.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    try {
      await loadGoogleFontFromInput();
    } catch (error) {
      setStatus("Google font unavailable");
      console.error(error);
    }
  });

  controls.fontSelect.addEventListener("change", () => {
    void ensureSelectedGoogleFont();
  });

  controls.textInput.addEventListener("input", () => {
    syncLetterStrip();
    syncLetterControls();
  });

  if (controls.blockModeToggle) {
    controls.blockModeToggle.addEventListener("change", () => {
      state.blockMode = controls.blockModeToggle.checked;
      syncBlockModeUI();
      queueRender();
      if (state.blockMode) {
        firstTimeHint(
          "blockMode",
          "Block mode: # заголовок, ## подзаголовок, {hl=cyan}…{/} подсветка, --- разделитель",
          { ttl: 7000 },
        );
      }
    });
  }

  if (controls.blockTextInput) {
    controls.blockTextInput.addEventListener("input", () => {
      state.blockText = controls.blockTextInput.value;
      queueRender();
    });
  }

  setupAudioEvents();

  document.querySelector("#letterStrip").addEventListener("click", (event) => {
    const button = event.target.closest(".letter-chip");
    if (!button) return;
    state.selectedLetter = Number(button.dataset.index);
    syncLetterStrip();
    syncLetterControls();
    queueRender();
  });

  letterRangeIds.forEach((id) => {
    controls[id].addEventListener("input", () => {
      setSelectedLetterEditFromControls();
      updateOutputs();
      queueRender();
    });
  });

  document.querySelector("#glyphPointGrid").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-point]");
    if (!button) return;
    state.selectedPoint = button.dataset.point;
    syncGlyphPointControls();
    queueRender();
  });

  ["glyphPointX", "glyphPointY"].forEach((id) => {
    controls[id].addEventListener("input", () => {
      setSelectedGlyphPointFromControls();
      updateOutputs();
      queueRender();
    });
  });

  buttons.glyphPointReset.addEventListener("click", () => {
    const edit = getSelectedLetterEdit();
    edit.points = normalizeGlyphPoints(defaultGlyphPoints);
    if (isDefaultLetterEdit(edit)) {
      delete state.letterEdits[state.selectedLetter];
    } else {
      state.letterEdits[state.selectedLetter] = edit;
    }
    syncLetterControls();
    syncLetterStrip();
    queueRender();
  });

  buttons.letterReset.addEventListener("click", () => {
    delete state.letterEdits[state.selectedLetter];
    syncLetterControls();
    syncLetterStrip();
    queueRender();
  });

  buttons.letterStagger.addEventListener("click", () => {
    applyLetterStagger("loose");
  });

  buttons.letterSecurity.addEventListener("click", () => {
    applyLetterStagger("security");
  });

  cellRangeIds.forEach((id) => {
    controls[id].addEventListener("input", () => {
      setSelectedCellEditFromControls();
      updateOutputs();
      queueRender();
    });
  });

  buttons.cellReset.addEventListener("click", () => {
    state.cellEdits = {};
    syncCellControls();
    queueRender();
  });

  document.querySelector("#cellMap").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-col]");
    if (!button) return;
    setSelectedCell(Number(button.dataset.col), Number(button.dataset.row));
    queueRender();
  });

  buttons.brushClear.addEventListener("click", () => {
    withUndoToast("Brush strokes", () => {
      state.brushStrokes = [];
      queueRender();
    });
  });

  buttons.pinClear.addEventListener("click", () => {
    withUndoToast("Pins", () => {
      state.pins = [];
      queueRender();
    });
  });

  buttons.graphicClear?.addEventListener("click", () => {
    state.graphicStrokes = [];
    queueRender();
    setStatus("graphic strokes cleared");
  });

  buttons.layerReset?.addEventListener("click", () => {
    withUndoToast("Layers reset", resetLayerStackControls);
  });

  document.querySelector(".stack-action-grid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-stack-preset]");
    if (!button) return;
    withUndoToast(`Stack ${button.textContent.trim()}`, () => applyLayerStackPreset(button.dataset.stackPreset));
  });

  document.querySelector("#graphicLibraryGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-graphic-pack]");
    if (!button) return;
    withUndoToast(`Graphic ${button.textContent.trim()}`, () => applyGraphicLibraryPack(button.dataset.graphicPack));
  });

  controls.audioBrushBakeButton?.addEventListener("click", () => {
    withUndoToast("Audio brush", bakeAudioBrushStrokes);
  });

  buttons.flashGenerate?.addEventListener("click", () => {
    withUndoToast("Flashes", () => generateGraphicFlashes({ replace: true }));
  });

  buttons.flashAdd?.addEventListener("click", () => {
    withUndoToast("More flashes", () => generateGraphicFlashes({ replace: false }));
  });

  buttons.flashClear?.addEventListener("click", () => {
    withUndoToast("Flashes", clearGraphicFlashes);
  });

  controls.graphicDrawToggle?.addEventListener("change", () => {
    if (controls.graphicDrawToggle.checked) {
      controls.lettersOnlyToggle.checked = false;
      controls.transparentToggle.checked = false;
      state.toggles.brush = false;
      state.toggles.pins = false;
      state.toggles.glyphPoints = false;
      state.toggles.meshEdit = false;
      state.toggles.letters = false;
      setRightPanelTab("graphics");
      syncGraphicTabs("draw");
      setStatus("draw retro impulses on canvas");
    }
    syncToggleButtons();
    queueRender();
  });

  controls.graphicMode?.addEventListener("change", () => {
    revealSceneForGraphicMode();
    updateOutputs();
    queueRender();
  });

  buttons.clearBackground.addEventListener("click", clearBackgroundElements);
  buttons.electricPreset.addEventListener("click", applyElectricChargePreset);
  buttons.impulsePreset.addEventListener("click", applyImpulseMonoPreset);
  buttons.readableBlastPreset?.addEventListener("click", applyReadableBlastPreset);
  buttons.threeReset.addEventListener("click", resetThreeEdit);

  [controls.textVisibleToggle, controls.stageGridToggle, controls.stageShardsToggle, controls.editionText].forEach((control) => {
    control?.addEventListener("input", () => {
      syncToggleButtons();
      tintCache.clear();
      queueRender();
    });
    control?.addEventListener("change", () => {
      syncToggleButtons();
      tintCache.clear();
      queueRender();
    });
  });

  controls.lettersOnlyToggle.addEventListener("change", () => {
    if (controls.lettersOnlyToggle.checked) {
      controls.transparentToggle.checked = true;
      state.toggles.mesh = false;
      state.toggles.letters = false;
      state.toggles.meshEdit = false;
      state.toggles.threeEdit = false;
      state.toggles.brush = false;
      state.toggles.pins = false;
      state.toggles.glyphPoints = false;
      state.toggles.ghost = false;
      state.toggles.trail = false;
      controls.graphicDrawToggle.checked = false;
      setStatus("letters only mode");
    }
    syncToggleButtons();
    tintCache.clear();
    queueRender();
  });

  buttons.mutate.addEventListener("click", () => mutateDesign(0.68));
  buttons.mutateSoft.addEventListener("click", () => mutateDesign(0.38));
  buttons.mutateWild.addEventListener("click", () => mutateDesign(1));

  buttons.snapshot.addEventListener("click", () => {
    saveVariant();
    setStatus(`variant ${state.activeVariant + 1} saved`);
  });

  buttons.captureA.addEventListener("click", () => {
    state.keyframes.a = captureDesignSnapshot();
    setStatus("keyframe A captured");
  });

  buttons.captureB.addEventListener("click", () => {
    state.keyframes.b = captureDesignSnapshot();
    setStatus("keyframe B captured");
  });

  buttons.swapKeyframes.addEventListener("click", () => {
    [state.keyframes.a, state.keyframes.b] = [state.keyframes.b, state.keyframes.a];
    queueRender();
  });

  buttons.keyframeReset.addEventListener("click", () => {
    const prev = { a: state.keyframes.a, b: state.keyframes.b, presetA: state.keyframes.presetA, presetB: state.keyframes.presetB };
    state.keyframes = { a: null, b: null };
    controls.keyframeToggle.checked = false;
    controls.keyframeBlend.value = 0;
    updateOutputs();
    queueRender();
    syncMotionButtons();
    toast("Keyframes cleared", {
      action: "Undo",
      ttl: 4500,
      onAction: () => {
        state.keyframes = { ...prev };
        controls.keyframeToggle.checked = true;
        syncMotionButtons();
        queueRender();
      },
    });
  });

  buttons.clearVariants.addEventListener("click", () => {
    const prev = state.variants.slice();
    state.variants = [];
    state.activeVariant = -1;
    syncVariantStrip();
    toast(`Variants cleared · ${prev.length}`, {
      action: "Undo",
      ttl: 4500,
      onAction: () => {
        state.variants = prev;
        syncVariantStrip();
      },
    });
  });

  document.querySelector("#variantStrip").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-variant]");
    if (!button) return;
    state.activeVariant = Number(button.dataset.variant);
    restoreDesignSnapshot(state.variants[state.activeVariant]);
    syncVariantStrip();
  });

  buttons.motionPlay.addEventListener("click", () => {
    setRightPanelTab("motion");
    toggleMotion();
  });

  buttons.motionReset.addEventListener("click", () => {
    setRightPanelTab("motion");
    state.motion.time = 0;
    stopMotion();
  });

  controls.motionTimeSlider.addEventListener("input", () => {
    isScrubbingMotion = true;
    const duration = Math.max(0.1, num("motionDuration"));
    state.motion.time = (Number(controls.motionTimeSlider.value) / 1000) * duration;
    updateMotionTrack();
    queueRender();
  });

  controls.motionTimeSlider.addEventListener("change", () => {
    isScrubbingMotion = false;
    updateMotionTrack();
    queueRender();
  });

  controls.motionSmoothToggle.addEventListener("change", () => {
    if (controls.motionSmoothToggle.checked && num("motionFps") < 30) {
      controls.motionFps.value = 30;
      updateOutputs();
    }
    queueRender();
  });

  buttons.cameraToggle?.addEventListener("click", () => {
    setRightPanelTab("motion");
    toggleCameraReactor();
  });

  [controls.cameraPreviewToggle, controls.cameraStageToggle].forEach((control) => {
    control?.addEventListener("change", () => {
      if (control.checked && !cameraStream) setStatus("camera reactor: нажми Start camera");
      if (control === controls.cameraStageToggle && control.checked) {
        controls.lettersOnlyToggle.checked = false;
      }
      syncCameraUI();
      syncToggleButtons();
      updateOutputs();
      queueRender();
    });
  });

  [controls.cameraReactionMode, controls.cameraVideoStyle, controls.cameraHandMode, controls.cameraVideoPlacement].forEach((control) => {
    control?.addEventListener("change", () => {
      armCameraVideoLayer({ reactive: true });
      updateOutputs();
      queueRender();
    });
  });

  [controls.cameraHandBreak, controls.cameraHandStretch, controls.cameraPixelTear].forEach((control) => {
    control?.addEventListener("input", () => {
      armCameraVideoLayer({ reactive: true });
      queueRender();
    });
  });

  controls.cameraReactiveToggle?.addEventListener("change", () => {
    cameraStatusOverride = "";
    if (controls.cameraReactiveToggle.checked) {
      setRightPanelTab("motion");
      controls.lettersOnlyToggle.checked = false;
      if (controls.graphicMode?.value === "off") controls.graphicMode.value = "retro-bursts";
      setLayerState("graphics", true, Math.max(75, Number(controls.layerGraphicsOpacity?.value || 100)));
      setLayerState("impulse", true, Math.max(65, Number(controls.layerImpulseOpacity?.value || 100)));
      setLayerState("electric", true, Math.max(55, Number(controls.layerElectricOpacity?.value || 100)));
      if (!cameraStream) setStatus("camera reactor: нажми Start camera");
    }
    syncCameraUI();
    syncToggleButtons();
    updateOutputs();
    queueRender();
  });

  document.querySelector("#motionPresetGrid").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-motion]");
    if (!button) return;
    setRightPanelTab("motion");
    state.motion.preset = button.dataset.motion;
    if (state.motion.preset === "echo") {
      controls.motionEcho.value = Math.max(num("motionEcho"), 5);
      controls.motionBlur.value = Math.max(num("motionBlur"), 8);
    }
    if (state.motion.preset === "glitch") {
      controls.motionPosterize.value = Math.max(num("motionPosterize"), 12);
    }
    if (state.motion.preset === "current") {
      controls.electricMode.value = controls.electricMode.value === "off" ? "current" : controls.electricMode.value;
      controls.electricCurrent.value = Math.max(num("electricCurrent"), 92);
      controls.electricNeon.value = Math.max(num("electricNeon"), 48);
    }
    if (state.motion.preset === "hum") {
      controls.electricMode.value = controls.electricMode.value === "off" ? "hum" : controls.electricMode.value;
      controls.electricFrequency.value = Math.max(num("electricFrequency"), 10);
      controls.motionPosterize.value = 0;
    }
    if (state.motion.preset === "discharge") {
      controls.electricMode.value = "short";
      controls.electricVoltage.value = Math.max(num("electricVoltage"), 116);
      controls.electricArcs.value = Math.max(num("electricArcs"), 10);
    }
    if (state.motion.preset === "overload") {
      controls.electricMode.value = "overload";
      controls.electricOverload.value = Math.max(num("electricOverload"), 86);
      controls.motionPosterize.value = Math.max(num("motionPosterize"), 10);
    }
    if (state.motion.preset === "scan") {
      controls.motionScan.value = Math.max(num("motionScan"), 88);
      controls.filterMode.value = controls.filterMode.value === "none" ? "lcd" : controls.filterMode.value;
    }
    if (state.motion.preset === "flicker") {
      controls.motionStrobe.value = Math.max(num("motionStrobe"), 92);
      controls.filterMode.value = controls.filterMode.value === "none" ? "bloom" : controls.filterMode.value;
      controls.filterAmount.value = Math.max(num("filterAmount"), 42);
    }
    if (state.motion.preset === "shake") {
      controls.motionNoise.value = Math.max(num("motionNoise"), 80);
      controls.motionDrift.value = Math.max(num("motionDrift"), 96);
      controls.motionFps.value = Math.min(num("motionFps"), 24);
    }
    if (state.motion.preset === "zoom") {
      controls.motionZoom.value = Math.max(num("motionZoom"), 118);
      controls.motionDrift.value = Math.max(num("motionDrift"), 84);
    }
    if (state.motion.preset === "spin3d") {
      controls.threeMode.value = controls.threeMode.value === "none" ? "ribbon" : controls.threeMode.value;
      controls.motionRotate.value = Math.max(num("motionRotate"), 112);
      controls.motionZoom.value = Math.max(num("motionZoom"), 70);
      controls.threeDepth.value = Math.max(num("threeDepth"), 82);
    }
    if (state.motion.preset === "melt") {
      controls.motionDrift.value = Math.max(num("motionDrift"), 112);
      controls.motionNoise.value = Math.max(num("motionNoise"), 52);
      controls.motionWave.value = Math.max(num("motionWave"), 86);
    }
    if (state.motion.preset === "phase") {
      controls.motionPhaseShift.value = controls.motionPhaseShift.value === "0" ? "45" : controls.motionPhaseShift.value;
      controls.motionCells.value = Math.max(num("motionCells"), 64);
      controls.motionRotate.value = Math.max(num("motionRotate"), 72);
    }
    if (state.motion.preset === "vhs") {
      controls.layoutMode.value = controls.layoutMode.value === "free" ? "vhs" : controls.layoutMode.value;
      controls.motionScan.value = Math.max(num("motionScan"), 104);
      controls.motionNoise.value = Math.max(num("motionNoise"), 72);
      controls.filterMode.value = "crt";
      controls.motionFps.value = Math.min(num("motionFps"), 24);
    }
    if (state.motion.preset === "impulsejump") {
      controls.impulseMode.value = controls.impulseMode.value === "off" ? "full" : controls.impulseMode.value;
      controls.impulseField.value = Math.max(num("impulseField"), 92);
      controls.impulseBit.value = Math.max(num("impulseBit"), 96);
      controls.impulseJump.value = Math.max(num("impulseJump"), 88);
      controls.impulseDebris.value = Math.max(num("impulseDebris"), 70);
      controls.impulseTopo.value = Math.max(num("impulseTopo"), 78);
      controls.impulseBoot.value = Math.max(num("impulseBoot"), 52);
      controls.impulseRays.value = Math.max(num("impulseRays"), 58);
      controls.impulseRings.value = Math.max(num("impulseRings"), 34);
      controls.impulseTicks.value = Math.max(num("impulseTicks"), 66);
      controls.motionSmoothToggle.checked = true;
      controls.motionPosterize.value = Math.max(num("motionPosterize"), 10);
      controls.motionScan.value = Math.max(num("motionScan"), 78);
      controls.motionNoise.value = Math.max(num("motionNoise"), 62);
      controls.motionFps.value = Math.max(num("motionFps"), 30);
    }
    if (state.motion.preset === "magnetic") {
      controls.electricMode.value = controls.electricMode.value === "off" ? "magnetic" : controls.electricMode.value;
      controls.threeMode.value = controls.threeMode.value === "none" ? "magnet" : controls.threeMode.value;
      controls.motionCells.value = Math.max(num("motionCells"), 58);
      controls.motionRotate.value = Math.max(num("motionRotate"), 78);
    }
    if (state.motion.preset === "plasma") {
      controls.electricMode.value = controls.electricMode.value === "off" ? "full" : controls.electricMode.value;
      controls.threeMode.value = controls.threeMode.value === "none" ? "plasma" : controls.threeMode.value;
      controls.filterMode.value = controls.filterMode.value === "none" ? "thermal" : controls.filterMode.value;
      controls.motionNoise.value = Math.max(num("motionNoise"), 86);
      controls.motionWave.value = Math.max(num("motionWave"), 94);
    }
    syncMotionButtons();
    updateOutputs();
    queueRender();
  });

  controls.meshToggle.addEventListener("click", () => {
    setRightPanelTab("shape");
    state.toggles.mesh = !state.toggles.mesh;
    syncToggleButtons();
    queueRender();
  });
  controls.letterEditToggle.addEventListener("click", () => {
    setRightPanelTab("edit");
    state.toggles.letters = !state.toggles.letters;
    if (state.toggles.letters) {
      controls.graphicDrawToggle.checked = false;
      state.toggles.brush = false;
      state.toggles.pins = false;
      state.toggles.threeEdit = false;
    }
    syncToggleButtons();
    queueRender();
  });
  controls.meshEditToggle.addEventListener("click", () => {
    setRightPanelTab("edit");
    state.toggles.meshEdit = !state.toggles.meshEdit;
    if (state.toggles.meshEdit) state.toggles.mesh = true;
    if (state.toggles.meshEdit) {
      controls.graphicDrawToggle.checked = false;
      state.toggles.threeEdit = false;
    }
    syncToggleButtons();
    queueRender();
  });
  controls.threeEditToggle.addEventListener("click", () => {
    setRightPanelTab("shape");
    state.toggles.threeEdit = !state.toggles.threeEdit;
    if (state.toggles.threeEdit) {
      if (controls.threeMode.value === "none") {
        controls.threeMode.value = "electric";
        setRange("threeDepth", Math.max(num("threeDepth"), 70));
        setRange("threeBend", Math.max(num("threeBend"), 40));
      }
      state.toggles.brush = false;
      state.toggles.pins = false;
      state.toggles.glyphPoints = false;
      state.toggles.letters = false;
      state.toggles.meshEdit = false;
      controls.graphicDrawToggle.checked = false;
      setStatus("3D edit: drag to rotate, Shift + drag for Z");
    }
    syncToggleButtons();
    updateOutputs();
    queueRender();
  });
  controls.brushToggle.addEventListener("click", () => {
    setRightPanelTab("edit");
    state.toggles.brush = !state.toggles.brush;
    if (state.toggles.brush) {
      controls.graphicDrawToggle.checked = false;
      state.toggles.pins = false;
      state.toggles.glyphPoints = false;
      state.toggles.letters = false;
      state.toggles.threeEdit = false;
    }
    syncToggleButtons();
    queueRender();
  });
  controls.pinToggle.addEventListener("click", () => {
    setRightPanelTab("edit");
    state.toggles.pins = !state.toggles.pins;
    if (state.toggles.pins) {
      controls.graphicDrawToggle.checked = false;
      state.toggles.brush = false;
      state.toggles.glyphPoints = false;
      state.toggles.letters = false;
      state.toggles.threeEdit = false;
    }
    syncToggleButtons();
    queueRender();
  });
  controls.glyphPointToggle.addEventListener("click", () => {
    setRightPanelTab("edit");
    state.toggles.glyphPoints = !state.toggles.glyphPoints;
    if (state.toggles.glyphPoints) {
      controls.graphicDrawToggle.checked = false;
      state.toggles.brush = false;
      state.toggles.pins = false;
      state.toggles.letters = false;
      state.toggles.threeEdit = false;
    }
    syncToggleButtons();
    queueRender();
  });
  controls.ghostToggle.addEventListener("click", () => {
    state.toggles.ghost = !state.toggles.ghost;
    syncToggleButtons();
    queueRender();
  });
  controls.trailToggle.addEventListener("click", () => {
    state.toggles.trail = !state.toggles.trail;
    syncToggleButtons();
    queueRender();
  });

  document.querySelector("#presetGrid").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-preset]");
    if (!button) return;
    applyPreset(button.dataset.preset);
  });

  document.querySelector("#characterPresetGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-character-preset]");
    if (!button) return;
    setRightPanelTab("shape");
    applyCharacterControlPreset(button.dataset.characterPreset);
  });

  document.querySelector("#graphicPresetGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-graphic-preset]");
    if (!button) return;
    setRightPanelTab("graphics");
    applyGraphicControlPreset(button.dataset.graphicPreset);
  });

  document.querySelector("#securityRefGrid")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-ref-action]");
    if (!button) return;
    applySecurityReferenceAction(button.dataset.refAction);
  });

  controls.presetSelect.addEventListener("change", () => {
    applyPreset(controls.presetSelect.value);
  });

  buttons.presetApply.addEventListener("click", () => {
    applyPreset(controls.presetSelect.value);
  });

  buttons.saveUserPreset.addEventListener("click", saveCurrentUserPreset);
  buttons.exportUserPreset.addEventListener("click", exportCurrentUserPreset);
  buttons.importUserPreset.addEventListener("click", () => {
    controls.importUserPresetFile.click();
  });
  controls.importUserPresetFile.addEventListener("change", async (event) => {
    const [file] = event.target.files;
    try {
      await importUserPresetFile(file);
    } catch (error) {
      console.error(error);
      setStatus("preset import failed");
    } finally {
      event.target.value = "";
    }
  });

  document.querySelector("#textToolGrid").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-text-tool]");
    if (!button) return;
    applyTextTool(button.dataset.textTool);
  });

  // Destructive actions show an Undo toast that restores the snapshot taken
  // right before the action ran.
  buttons.reset.addEventListener("click", () => {
    const before = captureDesignSnapshot();
    before.text = controls.textInput?.value || "";
    before.blockText = state.blockText;
    resetEditor();
    toast("Reset applied", {
      action: "Undo",
      ttl: 5000,
      onAction: () => {
        restoreDesignSnapshot(before);
        if (before.text != null && controls.textInput) controls.textInput.value = before.text;
        if (before.blockText != null) state.blockText = before.blockText;
        syncBlockModeUI();
        syncToggleButtons();
        syncMotionButtons();
        updateOutputs();
        queueRender();
        toast("Reset undone", { variant: "info", ttl: 1500 });
      },
    });
  });
  buttons.randomize.addEventListener("click", () => {
    const before = captureDesignSnapshot();
    before.text = controls.textInput?.value || "";
    before.blockText = state.blockText;
    randomize();
    toast("Randomized", {
      action: "Undo",
      ttl: 4000,
      onAction: () => {
        restoreDesignSnapshot(before);
        if (before.text != null && controls.textInput) controls.textInput.value = before.text;
        if (before.blockText != null) state.blockText = before.blockText;
        syncBlockModeUI();
        syncToggleButtons();
        syncMotionButtons();
        updateOutputs();
        queueRender();
      },
    });
  });
  buttons.exportPng.addEventListener("click", exportPng);
  buttons.exportSvg.addEventListener("click", exportSvg);
  buttons.exportAnimation.addEventListener("click", exportAnimation);
  if (controls.liveRecordButton) {
    controls.liveRecordButton.addEventListener("click", toggleLiveRecord);
  }
  if (controls.generateFromTextButton) {
    controls.generateFromTextButton.addEventListener("click", generateFromText);
  }
  if (controls.undoButton) {
    controls.undoButton.addEventListener("click", undo);
  }
  if (controls.redoButton) {
    controls.redoButton.addEventListener("click", redo);
  }
  if (controls.shortcutsButton) {
    controls.shortcutsButton.addEventListener("click", showShortcutsModal);
  }
  if (controls.themeButton) {
    controls.themeButton.addEventListener("click", () => {
      setTheme(getCurrentTheme() === "light" ? "dark" : "light");
    });
  }

  // Context menus
  const presetGrid = document.querySelector("#presetGrid");
  if (presetGrid) {
    presetGrid.addEventListener("contextmenu", (event) => {
      const btn = event.target.closest("button[data-preset]");
      if (!btn) return;
      event.preventDefault();
      const name = btn.dataset.preset;
      openContextMenu([
        { label: "Apply", action: () => applyPreset(name) },
        { label: "Set as Keyframe A", action: () => assignPresetToSlot("a", name) },
        { label: "Set as Keyframe B", action: () => assignPresetToSlot("b", name) },
        "-",
        { label: "Hide from list", action: () => {
            HIDDEN_PRESETS.add(name);
            syncPresetGrid();
            toast(`Hidden: ${name}`, { variant: "info" });
          },
        },
      ], event.clientX, event.clientY);
    });
  }
  stage.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    openContextMenu([
      { label: "Copy frame as PNG", action: () => {
          try {
            canvas.toBlob(async (blob) => {
              if (!blob) return;
              await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
              toast("✓ Copied to clipboard", { variant: "info" });
            });
          } catch (e) { toast("Clipboard write failed", { variant: "warn" }); }
        },
      },
      { label: "Save frame as PNG", action: exportPng },
      "-",
      { label: "Save as Keyframe A", action: () => {
          state.keyframes.a = captureDesignSnapshot();
          toast("Keyframe A captured");
          syncMotionButtons();
        },
      },
      { label: "Save as Keyframe B", action: () => {
          state.keyframes.b = captureDesignSnapshot();
          toast("Keyframe B captured");
          syncMotionButtons();
        },
      },
      "-",
      { label: "Snapshot to variants", action: () => {
          saveVariant();
          toast("✓ Snapshot saved");
        },
      },
    ], event.clientX, event.clientY);
  });
  controls.canvasSizeMode.addEventListener("change", () => {
    applyCanvasPreset(controls.canvasSizeMode.value);
  });
  [controls.canvasWidth, controls.canvasHeight].forEach((control) => {
    control.addEventListener("input", () => {
      applyCustomCanvasSizeDraft(controls.canvasWidth.value, controls.canvasHeight.value);
    });
    control.addEventListener("change", () => {
      const min = Number(control.min || 0);
      const max = Number(control.max || 9999);
      const value = Math.min(max, Math.max(min, Math.round(Number(control.value) || min)));
      control.value = String(value);
      applyCustomCanvasSize(controls.canvasWidth.value, controls.canvasHeight.value);
    });
  });
  document.querySelectorAll("[data-canvas-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      applyCanvasPreset(button.dataset.canvasPreset);
    });
  });
  controls.photoCanvasSizeMode?.addEventListener("change", () => {
    applyCanvasPreset(controls.photoCanvasSizeMode.value);
  });
  [controls.photoCanvasWidth, controls.photoCanvasHeight].forEach((control) => {
    control?.addEventListener("input", () => {
      applyCustomCanvasSizeDraft(controls.photoCanvasWidth.value, controls.photoCanvasHeight.value);
    });
    control?.addEventListener("change", () => {
      applyCustomCanvasSize(controls.photoCanvasWidth.value, controls.photoCanvasHeight.value);
    });
  });
  document.querySelectorAll("[data-photo-canvas-preset]").forEach((button) => {
    button.addEventListener("click", () => {
      applyCanvasPreset(button.dataset.photoCanvasPreset);
      setRightPanelTab("photo");
    });
  });
  controls.animSize.addEventListener("change", syncAnimationSizeFields);
  controls.animWidth.addEventListener("input", () => {
    controls.animSize.value = "custom";
  });
  controls.animHeight.addEventListener("input", () => {
    controls.animSize.value = "custom";
  });
  window.addEventListener("resize", resizeCanvas);

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const tag = target && target.tagName;
    const isEditable = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (target && target.isContentEditable);
    const cmd = event.metaKey || event.ctrlKey;

    if (cmd && (event.key === "s" || event.key === "S")) {
      event.preventDefault();
      if (event.shiftKey) {
        exportSvg();
      } else {
        exportPng();
      }
      return;
    }
    // Undo / Redo. Cmd+Z (Mac) / Ctrl+Z (Win); Cmd+Shift+Z or Cmd+Y for redo.
    if (cmd && (event.key === "z" || event.key === "Z")) {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (cmd && (event.key === "y" || event.key === "Y")) {
      event.preventDefault();
      redo();
      return;
    }
    // Cmd/Ctrl+E — quick PNG export alias.
    if (cmd && (event.key === "e" || event.key === "E")) {
      event.preventDefault();
      exportPng();
      return;
    }

    if (isEditable) return;

    if (event.key === " " || event.code === "Space") {
      event.preventDefault();
      toggleMotion();
      return;
    }
    if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      randomize();
      return;
    }
    // M — drop a music marker at the current audio playback time.
    if (event.key === "m" || event.key === "M") {
      if (!audioEngine.state.hasTrack) return;
      event.preventDefault();
      addAudioMarker(audioEngine.state.currentTime || 0);
      return;
    }
    // L — drop a lyric line. If lyrics mode isn't on yet, enable it first.
    // ⇧L snaps the timestamp to the nearest beat using the detected BPM.
    // If the bulk queue has items, the head of the queue is used as the text
    // instead of the current textInput contents.
    if (event.key === "l" || event.key === "L") {
      if (!audioEngine.state.hasTrack) return;
      event.preventDefault();
      if (!state.lyricsMode) toggleLyricsMode(true);
      const queued = peekLyricsQueue();
      const text = queued != null ? popLyricsQueue() : (controls.textInput?.value || "");
      addLyric(audioEngine.state.currentTime || 0, text, {
        snapToBeat: event.shiftKey,
      });
      return;
    }
    // N / P — jump to next / previous cue (merged markers + lyrics).
    if (event.key === "n" || event.key === "N" || event.key === "p" || event.key === "P") {
      if (!audioEngine.state.hasTrack) return;
      event.preventDefault();
      jumpCue(event.key === "n" || event.key === "N" ? 1 : -1);
      return;
    }
    // F — toggle stage / fullscreen mode (hide UI, canvas only).
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleStageMode();
      return;
    }
    // ? — open shortcuts cheatsheet.
    if (event.key === "?" || (event.shiftKey && event.key === "/")) {
      event.preventDefault();
      showShortcutsModal();
      return;
    }
    if (event.key === "Escape") {
      if (document.body.classList.contains("stage-mode")) {
        toggleStageMode(false);
        event.preventDefault();
        return;
      }
      if (state.motion.playing) {
        stopMotion();
        event.preventDefault();
      }
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const slider = controls.motionTimeSlider;
      if (!slider) return;
      event.preventDefault();
      const step = event.shiftKey ? 50 : 10;
      const min = Number(slider.min) || 0;
      const max = Number(slider.max) || 1000;
      const next = Math.max(min, Math.min(max, Number(slider.value) + (event.key === "ArrowLeft" ? -step : step)));
      slider.value = String(next);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
}

// ---------------------------------------------------------------------------
// Generative cover per track name — hash the current text, derive a seed,
// and deterministically dial in warp + FX values so the same name always
// produces the same composition (good for whole discographies). Font,
// colors and layout are left as-is.
// ---------------------------------------------------------------------------
function hashStringToSeed(str) {
  let h = 0x811c9dc5;
  const s = String(str || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h || 1;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) / 0xffffffff);
  };
}

function generateFromText() {
  const text = controls.textInput?.value || "";
  if (!text.trim()) {
    setStatus("Введи текст сначала");
    return;
  }
  const seed = hashStringToSeed(text.trim().toLowerCase());
  const rng = seededRandom(seed);
  const s = () => (rng() > 0.5 ? 1 : -1);
  const span = (min, max) => Math.round(min + rng() * (max - min));
  const signed = (min, max) => span(min, max) * s();

  // Warp parameters — wide range but still readable.
  setRange("wave", signed(0, 50));
  setRange("twist", signed(0, 70));
  setRange("shear", signed(0, 60));
  setRange("pinch", signed(0, 40));
  setRange("jitter", span(2, 24));
  setRange("depth", span(15, 65));
  setRange("arc", signed(0, 50));
  setRange("bulge", signed(0, 35));
  setRange("perspective", signed(0, 45));
  setRange("slice", rng() > 0.6 ? span(10, 50) : 0);
  setRange("spin", signed(0, 20));
  setRange("ripple", signed(0, 35));
  setRange("blockShift", rng() > 0.7 ? span(0, 50) : 0);
  setRange("fisheye", signed(0, 30));
  setRange("trail", rng() > 0.6 ? span(10, 50) : 0);

  // FX intensities
  setRange("strokeWidth", rng() > 0.5 ? span(0, 8) : 0);
  setRange("outlineLayers", rng() > 0.7 ? span(2, 4) : 1);
  setRange("glow", rng() > 0.5 ? span(0, 60) : 0);
  setRange("textureAmount", rng() > 0.5 ? span(20, 75) : 0);
  setRange("filterAmount", rng() > 0.5 ? span(20, 80) : 0);
  setRange("edgeImpulse", rng() > 0.7 ? span(20, 80) : 0);
  setRange("roughen", rng() > 0.8 ? span(10, 50) : 0);

  // Impulse map signature
  setRange("impulseField", span(20, 80));
  setRange("impulseBit", span(0, 70));
  setRange("impulseSparks", rng() > 0.5 ? span(0, 60) : 0);
  setRange("impulseRings", rng() > 0.6 ? span(0, 70) : 0);
  setRange("impulseTopo", rng() > 0.6 ? span(0, 65) : 0);
  setRange("impulseTicks", rng() > 0.7 ? span(0, 50) : 0);

  updateOutputs();
  scheduleUndoCapture();
  scheduleAutoSave();
  queueRender();
  setStatus(`generated from "${text.trim().slice(0, 24)}"`);
}

// ---------------------------------------------------------------------------
// Live recording — captures canvas in real time via MediaRecorder so audio
// reactivity, motion and any manual interaction during the take are all
// preserved. Different from exportAnimation which renders frame-by-frame.
// ---------------------------------------------------------------------------
let liveRecorder = null;
let liveRecorderChunks = [];
let liveRecorderTimerId = 0;
let liveRecorderStartedAt = 0;

function liveRecordMime(format) {
  const list = format === "mp4"
    ? ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=h264", "video/mp4"]
    : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return list.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || "";
}

function formatLiveTimer(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function updateLiveRecordTimer() {
  if (!controls.liveRecordTimer) return;
  controls.liveRecordTimer.textContent = formatLiveTimer(performance.now() - liveRecorderStartedAt);
}

function startLiveRecord() {
  if (liveRecorder) return;
  if (!canvas.captureStream || !window.MediaRecorder) {
    setStatus("Live record не поддерживается этим браузером");
    return;
  }
  const format = controls.liveRecordFormat?.value || "webm";
  const mime = liveRecordMime(format);
  if (!mime) {
    setStatus(`${format.toUpperCase()} не поддерживается, попробуй WebM`);
    return;
  }
  const bitrate = (controls.liveRecordBitrate ? Number(controls.liveRecordBitrate.value) : 8) * 1_000_000;
  liveRecorderChunks = [];
  const stream = canvas.captureStream(30);
  try {
    liveRecorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
  } catch (error) {
    console.warn("MediaRecorder error", error);
    setStatus("Не удалось запустить запись");
    return;
  }
  liveRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size) liveRecorderChunks.push(event.data);
  };
  liveRecorder.onstop = () => {
    const blob = new Blob(liveRecorderChunks, { type: mime || (format === "mp4" ? "video/mp4" : "video/webm") });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, `${exportFilenameSlug()}-live.${format}`);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    setStatus(`${format.toUpperCase()} saved · ${(blob.size / 1024 / 1024).toFixed(1)} MB`);
    liveRecorderChunks = [];
    stream.getTracks().forEach((t) => t.stop());
  };
  liveRecorder.start(1000); // collect chunks every second
  liveRecorderStartedAt = performance.now();
  liveRecorderTimerId = window.setInterval(updateLiveRecordTimer, 250);
  if (controls.liveRecordButton) {
    controls.liveRecordButton.classList.add("recording");
    controls.liveRecordButton.lastChild.nodeValue = " Stop";
  }
  if (controls.liveRecordStatus) controls.liveRecordStatus.textContent = "● REC";
  setStatus("live recording…");
}

function stopLiveRecord() {
  if (!liveRecorder) return;
  try { liveRecorder.stop(); } catch (e) { /* already stopped */ }
  liveRecorder = null;
  if (liveRecorderTimerId) {
    clearInterval(liveRecorderTimerId);
    liveRecorderTimerId = 0;
  }
  if (controls.liveRecordButton) {
    controls.liveRecordButton.classList.remove("recording");
    controls.liveRecordButton.lastChild.nodeValue = " Start REC";
  }
  if (controls.liveRecordStatus) controls.liveRecordStatus.textContent = "ready";
}

function toggleLiveRecord() {
  if (liveRecorder) stopLiveRecord();
  else startLiveRecord();
}

// ---------------------------------------------------------------------------
// Stage mode (fullscreen, no UI) — hotkey F, URL ?stage=1, Esc exits.
// ---------------------------------------------------------------------------
function toggleStageMode(force) {
  const want = typeof force === "boolean" ? force : !document.body.classList.contains("stage-mode");
  document.body.classList.toggle("stage-mode", want);
  setStatus(want ? "stage mode · press F or Esc to exit" : "stage mode off");
  // Canvas size may have changed because right/left panels are now hidden.
  setTimeout(() => resizeCanvas(), 50);
}

// ---------------------------------------------------------------------------
// Auto-save and Undo/Redo
// ---------------------------------------------------------------------------
const AUTOSAVE_KEY = "electro.autosave.v1";
const CUES_KEY = "electro.cues.v1";
const AUTOSAVE_SCHEMA_VERSION = 4;

// Persist markers + lyrics keyed by track fingerprint, so revisiting the same
// file resurrects the cue timeline. Debounced via setTimeout.
let cuesSaveTimer = 0;
scheduleSaveCues = function () {
  if (cuesSaveTimer) return;
  cuesSaveTimer = window.setTimeout(() => {
    cuesSaveTimer = 0;
    try {
      if (!currentTrackFingerprint) return;
      const raw = window.localStorage.getItem(CUES_KEY);
      const store = raw ? JSON.parse(raw) : {};
      store[currentTrackFingerprint] = {
        markers: state.audioMarkers || [],
        lyrics: state.lyrics || [],
        savedAt: Date.now(),
      };
      window.localStorage.setItem(CUES_KEY, JSON.stringify(store));
    } catch (error) {
      // Quota exceeded or json corrupt — ignore, persistence is best-effort.
    }
  }, 600);
};

function loadCuesForFingerprint(fingerprint) {
  if (!fingerprint) return null;
  try {
    const raw = window.localStorage.getItem(CUES_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw);
    return store?.[fingerprint] || null;
  } catch (error) {
    return null;
  }
}

const UNDO_LIMIT = 40;
let undoStack = [];
let redoStack = [];
let undoTimer = 0;
let suppressUndoCapture = false;
let autoSaveTimer = 0;

function stripLegacyGraphicSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return snapshot;
  const controlsSnap = snapshot.controls || {};
  controlsSnap.lettersOnlyToggle = true;
  controlsSnap.transparentToggle = true;
  controlsSnap.graphicMode = defaultFx.graphicMode;
  controlsSnap.graphicBrushMode = defaultFx.graphicBrushMode;
  controlsSnap.graphicDrawToggle = false;
  controlsSnap.graphicColor = defaultFx.graphicColor;
  graphicRangeIds.forEach((id) => {
    controlsSnap[id] = String(defaultFx[id] ?? controls[id]?.defaultValue ?? 0);
  });
  snapshot.graphicStrokes = [];
  snapshot.toggles = {
    ...(snapshot.toggles || {}),
    mesh: false,
    letters: false,
    meshEdit: false,
    threeEdit: false,
    brush: false,
    pins: false,
    glyphPoints: false,
    ghost: false,
    trail: false,
  };
  snapshot.controls = controlsSnap;
  return snapshot;
}

function captureUndoSnapshot() {
  if (suppressUndoCapture) return;
  try {
    const snap = captureDesignSnapshot();
    snap.text = controls.textInput?.value || "";
    snap.blockText = state.blockText;
    snap.blockMode = state.blockMode;
    undoStack.push(snap);
    if (undoStack.length > UNDO_LIMIT) undoStack.shift();
    // New action invalidates redo history.
    redoStack = [];
  } catch (error) {
    console.warn("undo capture failed", error);
  }
}

function scheduleUndoCapture() {
  if (undoTimer) return;
  undoTimer = window.setTimeout(() => {
    undoTimer = 0;
    captureUndoSnapshot();
  }, 350);
}

function applyHistorySnapshot(snap) {
  if (!snap) return;
  suppressUndoCapture = true;
  try {
    restoreDesignSnapshot(snap);
    if (snap.text != null && controls.textInput) controls.textInput.value = snap.text;
    if (snap.blockText != null) state.blockText = snap.blockText;
    if (snap.blockMode != null) state.blockMode = Boolean(snap.blockMode);
    syncBlockModeUI();
    syncToggleButtons();
    syncMotionButtons();
    updateOutputs();
    queueRender();
  } finally {
    suppressUndoCapture = false;
  }
}

function undo() {
  if (undoStack.length < 2) return;
  const current = undoStack.pop();
  redoStack.push(current);
  if (redoStack.length > UNDO_LIMIT) redoStack.shift();
  const previous = undoStack[undoStack.length - 1];
  applyHistorySnapshot(previous);
  setStatus("undo");
}

function redo() {
  const next = redoStack.pop();
  if (!next) return;
  undoStack.push(next);
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  applyHistorySnapshot(next);
  setStatus("redo");
}

function persistAutoSave() {
  try {
    const snap = captureDesignSnapshot();
    snap.schemaVersion = AUTOSAVE_SCHEMA_VERSION;
    snap.text = controls.textInput?.value || "";
    snap.blockText = state.blockText;
    snap.blockMode = state.blockMode;
    window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(snap));
  } catch (error) {
    // Ignore — quota / private mode / etc.
  }
}

function scheduleAutoSave() {
  if (autoSaveTimer) return;
  autoSaveTimer = window.setTimeout(() => {
    autoSaveTimer = 0;
    persistAutoSave();
  }, 800);
}

function loadAutoSave() {
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap !== "object") return false;
    if (Number(snap.schemaVersion || 1) < AUTOSAVE_SCHEMA_VERSION) {
      stripLegacyGraphicSnapshot(snap);
      snap.schemaVersion = AUTOSAVE_SCHEMA_VERSION;
      try {
        window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(snap));
      } catch (error) {}
    }
    suppressUndoCapture = true;
    restoreDesignSnapshot(snap);
    if (snap.text != null && controls.textInput) controls.textInput.value = snap.text;
    if (snap.blockText != null) state.blockText = snap.blockText;
    if (snap.blockMode != null) state.blockMode = Boolean(snap.blockMode);
    suppressUndoCapture = false;
    return true;
  } catch (error) {
    return false;
  }
}

loadUserPresets();
syncPresetGrid();
upgradeRangeOutputs();
// Pick up the seed value for block-mode text from the textarea attribute.
if (controls.blockTextInput) state.blockText = controls.blockTextInput.value;
attachEvents();
setupDragging();
setRightPanelTab();
syncGraphicTabs();
syncPhotoPresetButtons("");
updatePhotoStatus();
syncBlockModeUI();
syncAudioUI();
applyControlTooltips();
attachLockToggles();
attachSectionResetButtons();
// Theme restore.
try {
  const savedTheme = window.localStorage.getItem("electro.theme.v1");
  if (savedTheme === "light") setTheme("light");
} catch (e) {}
syncToggleButtons();
syncMotionButtons();
syncLetterStrip(true);
syncLetterControls();
syncCellControls();
syncVariantStrip();
updateOutputs();
syncCanvasSizeFields();
resizeCanvas();
syncAnimationSizeFields();

// First-time welcome onboarding.
firstTimeHint(
  "welcome",
  "Жми R для случайного варианта, Cmd+S для сохранения PNG, F для fullscreen, Cmd+Z отменяет.",
  { ttl: 8000 },
);

// Restore last editor state on load. Wrapped in try/catch in case the saved
// snapshot references controls that have been removed since.
try {
  if (loadAutoSave()) {
    syncBlockModeUI();
    syncToggleButtons();
    syncMotionButtons();
    syncLetterStrip(true);
    syncLetterControls();
    syncCellControls();
    updateOutputs();
    syncCanvasSizeFields();
    resizeCanvas();
    toast("Restored from last session", { variant: "info", ttl: 2400 });
  }
} catch (error) {
  console.warn("auto-save restore failed", error);
}

// Warn before closing if the user has edited something but not saved a preset.
window.addEventListener("beforeunload", (event) => {
  const lastSavedAt = window.localStorage.getItem("electro.userPresets.v1.touchedAt");
  // Auto-save covers most cases; only nag when there's NO persisted state
  // (which means autosave hasn't fired yet or storage is full).
  if (!window.localStorage.getItem(AUTOSAVE_KEY)) {
    event.preventDefault();
    event.returnValue = "";
  }
});
captureUndoSnapshot();
if (new URLSearchParams(window.location.search).get("stage") === "1") {
  toggleStageMode(true);
}

requestAnimationFrame(() => window.scrollTo(0, 0));
