# Primal Roots iPhone app

This folder wraps the web app in `../app` as a native iPhone app with Capacitor.
Build it on a Mac with Xcode installed (free from the Mac App Store).

## One-time setup (on the Mac, in Terminal)
1. Install Node.js LTS from nodejs.org.
2. `git clone https://github.com/primalrootsfitness/primal-roots-site.git && cd primal-roots-site/ios-app`
3. `npm install`
4. `npm run copy`
5. `npx cap add ios --packagemanager SPM`
6. `npm run icons` (makes every icon size from assets/icon-only.png)
7. `npx cap sync ios`
8. `npm run open` opens Xcode.

## In Xcode
- Select **App** in the left sidebar → **Signing & Capabilities** → Team: Primal Roots Fitness LLC.
- Bundle identifier: `fit.primalroots.app`
- Version 1.0, Build 1 (raise Build by 1 every upload).
- Top bar: choose **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect → Upload**.

## Every time the app changes
`git pull && npm run sync`, raise the Build number, Archive, Upload.
