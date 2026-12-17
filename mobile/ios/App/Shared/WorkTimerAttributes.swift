import Foundation
#if canImport(ActivityKit)
import ActivityKit

/// The running work timer, shown on the Lock Screen and in the Dynamic Island. Shared by the app and the widget extension.
@available(iOS 16.1, *)
struct WorkTimerAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var startedAt: Date
    }
    var title: String
}
#endif
