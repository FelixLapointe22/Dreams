import SwiftUI

@main
struct SplatShaperApp: App {
    var body: some Scene {
        WindowGroup {
            StudioView()
                .ignoresSafeArea()
                .statusBarHidden()
                .preferredColorScheme(.dark)
        }
    }
}

private struct StudioView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> StudioViewController {
        StudioViewController()
    }

    // SwiftUI can update the host during a rotation or split-screen resize.
    // Keep the original web view and its live project and undo history.
    func updateUIViewController(_ controller: StudioViewController, context: Context) {}
}
