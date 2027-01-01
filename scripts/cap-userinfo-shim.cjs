// Capacitor CLI(@ionic/utils-terminal)는 시작할 때 os.userInfo()를 호출합니다.
// 일부 컨테이너(uid가 /etc/passwd에 없는 환경)에서는 uv_os_get_passwd 가 ENOENT 로 실패하므로,
// 실패할 때만 최소 정보를 돌려주는 shim 을 --require 로 미리 주입합니다. (정상 환경에서는 아무 영향 없음)
'use strict';
const os = require('node:os');
const original = os.userInfo;
os.userInfo = function safeUserInfo(...args) {
  try {
    return original.apply(os, args);
  } catch (err) {
    return {
      uid: typeof process.getuid === 'function' ? process.getuid() : 1000,
      gid: typeof process.getgid === 'function' ? process.getgid() : 1000,
      username: process.env.USER || process.env.LOGNAME || 'builder',
      homedir: os.homedir(),
      shell: process.env.SHELL || '/bin/bash',
    };
  }
};
