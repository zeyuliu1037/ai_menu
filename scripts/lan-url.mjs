import os from 'node:os';

const ifaces = os.networkInterfaces();
const v4 = (name) => (ifaces[name] ?? []).find((n) => n.family === 'IPv4' && !n.internal);
const lan =
  v4('en0') ?? v4('en1') ??
  Object.values(ifaces).flat().find((n) => n && n.family === 'IPv4' && !n.internal);
console.log(lan ? `手机访问：http://${lan.address}:3000` : '没找到局域网地址，确认 Mac 已连上 Wi-Fi');
