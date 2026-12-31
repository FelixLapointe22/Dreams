// Only the installed app serves the editor from this origin. Browser and
// iPad Safari keep their own preferences, gallery and initial profile.
export const iPadApp = globalThis.location?.protocol === 'splatshaper:' && location.hostname === 'studio';
