// So o que o app usa da `qrcode` (ja vinha com a react-native-qrcode-svg).
declare module 'qrcode' {
  type Opcoes = { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H'; version?: number };
  const QRCode: {
    create(texto: string, opcoes?: Opcoes): { version: number; modules: { size: number; data: Uint8Array } };
  };
  export default QRCode;
}
