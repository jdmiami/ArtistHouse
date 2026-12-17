import Foundation
import Capacitor
import WidgetKit
import ActivityKit

/// Shared with the HouseWidget extension. Both targets need the App Groups capability with this group.
let widgetAppGroup = "group.com.makeartisthousegreatagain.app"

/// The web app hands the home screen widget a small snapshot (and a read-only token) through this.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "timerStart", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "timerStop", returnType: CAPPluginReturnPromise),
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), json.utf8.count <= 8000,
              let data = json.data(using: .utf8),
              (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else {
            call.reject("bad snapshot")
            return
        }
        UserDefaults(suiteName: widgetAppGroup)?.set(json, forKey: "snapshot")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func clear(_ call: CAPPluginCall) {
        UserDefaults(suiteName: widgetAppGroup)?.removeObject(forKey: "snapshot")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}

extension WidgetBridgePlugin {
    /// Show (or keep) the running work timer as a Live Activity. Idempotent: same start time → nothing changes.
    @objc func timerStart(_ call: CAPPluginCall) {
        guard let ms = call.getDouble("startedAt"), ms > 0 else {
            call.reject("missing startedAt")
            return
        }
        let title = String((call.getString("title") ?? "House work").prefix(80))
        guard #available(iOS 16.2, *), ActivityAuthorizationInfo().areActivitiesEnabled else {
            call.resolve()
            return
        }
        let start = Date(timeIntervalSince1970: ms / 1000)
        Task {
            var keep = false
            for a in Activity<WorkTimerAttributes>.activities {
                if !keep, abs(a.content.state.startedAt.timeIntervalSince(start)) < 1, a.attributes.title == title {
                    keep = true
                } else {
                    await a.end(nil, dismissalPolicy: .immediate)
                }
            }
            if !keep {
                _ = try? Activity.request(
                    attributes: WorkTimerAttributes(title: title),
                    content: .init(state: .init(startedAt: start), staleDate: start.addingTimeInterval(16 * 3600)),
                    pushType: nil
                )
            }
            call.resolve()
        }
    }

    @objc func timerStop(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else {
            call.resolve()
            return
        }
        Task {
            for a in Activity<WorkTimerAttributes>.activities { await a.end(nil, dismissalPolicy: .immediate) }
            call.resolve()
        }
    }
}

/// Capacitor's view controller plus the app's own local plugins.
class AppBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
