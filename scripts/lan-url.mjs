import os from 'node:os';

const nets = Object.values(os.networkInterfaces()).flat();
const lan = nets.find((n) => n && n.family === 'IPv4' && !n.internal);
console.log(lan ? `手机访问：http://${lan.address}:3000` : '没找到局域网地址，确认 Mac 已连上 Wi-Fi');
