// On your own computer you can try every route here. Online this page is read only:
// there the API only accepts changes from the Angular app (see middleware/security.js).
const local = ['localhost', '127.0.0.1'].includes(location.hostname);

SwaggerUIBundle({
  url: '/openapi.yaml',
  dom_id: '#swagger-ui',
  ...(local ? {} : { supportedSubmitMethods: [] }),
});
