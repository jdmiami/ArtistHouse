import UIKit
import Capacitor

// SwiftUI owns the window, and a scene delegate that implements scene(_:openURLContexts:) would take URL
// delivery away from App.swift's .onOpenURL — so this only handles Home Screen quick actions.
// Each quick action becomes an artisthouse://go/<type> link; the App plugin hands it to the web app
// (appUrlOpen is retained until the page listens, so a cold start works too).
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    private static let allowed: Set<String> = ["log", "quest", "oracle"]

    private func open(_ item: UIApplicationShortcutItem, after delay: TimeInterval) {
        guard SceneDelegate.allowed.contains(item.type), let url = URL(string: "artisthouse://go/\(item.type)") else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) {
            SceneDelegateProxy.shared.handle(openURL: url)
        }
    }

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        if let item = connectionOptions.shortcutItem { open(item, after: 1.0) }
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        open(shortcutItem, after: 0)
        completionHandler(true)
    }
}
