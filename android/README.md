# 《万灵仙途》Android 安装包

- 安装 APK 后，主菜单的「开始游戏」可离线游玩，进度保存在应用内。
- 手机和电脑连到同一局域网后，应用启动时会搜索房间。点「局域网联机」查看结果，或点「重新搜索」。电脑网页可先建房，手机点房间后确认加入。
- 手机也可在「局域网联机」里点「创建房间」。把房间页的邀请链接发给电脑，用电脑浏览器打开后确认加入。手机作为房主时，保持游戏在前台运行。
- 电脑要保持 `node lan-server.js` 运行。它会监听 UDP 8770 响应搜索。若电脑已运行旧版联机服务，可用 `node lan-discovery.js` 为当前服务临时启用搜索，现有房间可以继续玩。
- 跨网络对局可在「互联网联机」里粘贴现有 HTTPS 联机服务生成的邀请链接。手机的系统返回键可回到离线游戏。

## 构建

使用 Node.js、JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。安装包支持 Android 8 及以上，游戏画面使用系统 Android WebView。

首次构建时，在项目目录之外生成并保管签名密钥。后续更新使用同一份签名库并递增 AndroidManifest.xml 的 versionCode。

```text
keytool -genkeypair -keystore xiantu.p12 -storetype PKCS12 -alias xiantu -keyalg RSA -keysize 2048 -validity 10000
node android/build.js <JDK目录> <SDK build-tools目录> <android.jar> <签名库> wanling-xiantu.apk
```

运行构建前，将签名库密码设为环境变量 `XIANTU_KEYSTORE_PASSWORD`。构建会打包网页和素材，签名后验证 APK。手机联机继续使用电脑网页的现有服务器和房间。
