// Een lettertype in de app zelf, als bytes (angular.json, loader)
declare module '*.ttf' {
  const bytes: Uint8Array;
  export default bytes;
}
