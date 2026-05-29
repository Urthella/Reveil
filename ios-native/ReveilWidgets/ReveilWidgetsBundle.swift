import WidgetKit
import SwiftUI

@main
struct ReveilWidgetsBundle: WidgetBundle {
    var body: some Widget {
        StreakWidget()
        TodayHabitsWidget()
        ReveilLiveActivity()
    }
}
