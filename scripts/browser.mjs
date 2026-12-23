import { chromium } from 'playwright'
export async function openBrowser() {
  return chromium.launch({headless: true, args: [
    '--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform==='darwin'?['--use-angle=metal']:[]),
    '--disable-background-timer-throttling',
  ]})
}
export function device() {
  const gl = document.querySelector('canvas').getContext('webgl2')
  const ext = gl?.getExtension('WEBGL_debug_renderer_info')
  return {webgl:gl?.getParameter(gl.VERSION), gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,ua:navigator.userAgent}
}
