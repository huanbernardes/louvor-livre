# Componentes de áudio de terceiros

O aplicativo Louvor Livre usa licença MIT. Os arquivos de SoundTouchJS nesta pasta continuam sob **MPL-2.0**, com os avisos dos autores preservados. A licença completa está em [MPL-2.0.txt](MPL-2.0.txt).

- `@soundtouchjs/core` **2.1.1**, Copyright Olli Parviainen, Ryan Berdeen, Jakub Fiala, Steve “Cutter” Blades.
- `@soundtouchjs/interpolation-strategy-lanczos` **2.1.1**, parte do mesmo projeto.
- Origem: https://github.com/cutterbl/SoundTouchJS
- Os arquivos legíveis publicados nos pacotes npm estão em `soundtouch-core/.dist` e `soundtouch-lanczos/.dist`, sem alterações. Metadados, licenças, declarações e mapas de código acompanham os pacotes.
- `soundtouch.bundle.js` é uma distribuição IIFE gerada com esbuild **0.27.0**, com um cabeçalho de atribuição adicional. Não contém áudios de demonstração do fornecedor.
- O núcleo DSP não foi modificado. Os adaptadores e a interface do Louvor são arquivos separados, fora de `vendor`.

Integridade do pacote core publicado: `sha512-ccBiG9/zHdM1Sx1RUkXWBgRYFI1HCiUHHwRK8gAvVNgmcafBgUzRP6Czn7pUPcHgSQus+i3Eu3DlfBR24wqspA==`.

Integridade do pacote lanczos publicado: `sha512-EX4qVLnOJ9pKfL7iSPJSJDKDAoZ4d7JO7KTKMPVo2XIhlmT/2hTZC5dWL/R9Jv3XC7kyQeteeGcogWP6DPi47A==`.

Para reconstruir o bundle a partir dos fontes desta pasta, execute na raiz do projeto:

```powershell
npm exec --yes --package=esbuild@0.27.0 -- esbuild vendor/soundtouch-core/.dist/index.js --bundle --format=iife --global-name=StudioDSP --target=es2022 --minify --legal-comments=inline --alias:@soundtouchjs/interpolation-strategy-lanczos=./vendor/soundtouch-lanczos/.dist/index.js --outfile=vendor/soundtouch.bundle.js
```

Reaplique o cabeçalho de atribuição MPL-2.0 que identifica versões, autores e os links de fonte/licença. `node build.js` incorpora o bundle em uma string usada pelo worker; não é necessário npm install, CDN ou rede para iniciar esse worker no aplicativo gerado.

Os fontes e os adaptadores estão disponíveis no repositório público. Para substituir o motor, altere o bundle e/ou o adaptador `studio-pitch.js`, rode `npm test` e reconstrua com `node build.js`.
