import { Capacitor, registerPlugin } from '@capacitor/core';
import type { DeviceInfo } from '../types';
import { sanitizeDeviceInfo } from '../lib/device';

interface NativeDeviceInfoPlugin {
  read(): Promise<Record<string, unknown>>;
}

const NativeDeviceInfo = registerPlugin<NativeDeviceInfoPlugin>('DeviceInfo');

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function readNativeDeviceInfo(): Promise<DeviceInfo> {
  if (!isNativeAndroid()) {
    throw new Error('A leitura automática está disponível no aplicativo Android. Use a coleta ADB ou o preenchimento manual.');
  }
  const result = await NativeDeviceInfo.read();
  return sanitizeDeviceInfo(result);
}
