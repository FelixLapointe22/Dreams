import UIKit
import UniformTypeIdentifiers
import WebKit

@MainActor
final class StudioViewController: UIViewController, WKNavigationDelegate, WKUIDelegate,
                                  UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    private var web: WKWebView?
    private let exporter = StudioExport()
    private weak var picker: UIDocumentPickerViewController?
    private var finishOpen: (@MainActor ([URL]?) -> Void)?
    private var pendingError: String?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "LaunchBackground")
        exporter.onReady = { [weak self] file in self?.saveCopy(file) }
        exporter.onFailure = { [weak self] in self?.finishExport("failed") }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(interrupt), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
        openStudio()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        resume()
    }

    private func openStudio() {
        let configuration = WKWebViewConfiguration()
        guard let root = Bundle.main.resourceURL?.appendingPathComponent("StudioWeb", isDirectory: true),
              let resources = try? StudioResources(root: root) else {
            pendingError = "L’éditeur manque dans cette version. Relancez la préparation du projet iPad sur le Mac."
            resume()
            return
        }
        configuration.setURLSchemeHandler(resources, forURLScheme: StudioResources.scheme)
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true

        let studio = WKWebView(frame: view.bounds, configuration: configuration)
        studio.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        studio.navigationDelegate = self
        studio.uiDelegate = self
        studio.scrollView.contentInsetAdjustmentBehavior = .never
        studio.scrollView.bounces = false
        studio.allowsLinkPreview = false
        studio.isOpaque = false
        studio.backgroundColor = view.backgroundColor
        #if DEBUG
        studio.isInspectable = true
        #endif
        web?.removeFromSuperview()
        view.addSubview(studio)
        web = studio
        studio.load(URLRequest(url: StudioResources.start))
    }

    @objc private func interrupt() {
        // Give the existing input and game controllers the same rollback
        // and pause signal as a browser tab losing focus.
        web?.evaluateJavaScript("window.dispatchEvent(new Event('blur'))")
    }

    @objc private func becameActive() {
        // Balance the synthetic blur even when WKWebView kept keyboard focus.
        // The game still waits for Resume or a fresh Menu press.
        web?.evaluateJavaScript("window.dispatchEvent(new Event('focus'))")
        resume()
    }

    private func resume() {
        guard viewIfLoaded?.window != nil, UIApplication.shared.applicationState == .active,
              presentedViewController == nil, let message = pendingError else { return }
        pendingError = nil
        let alert = UIAlertController(title: "Atelier interrompu", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Rouvrir l’atelier", style: .default) { [weak self] _ in
            self?.openStudio()
        })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, action.targetFrame?.isMainFrame == true else {
            decisionHandler(.cancel)
            return
        }
        if action.shouldPerformDownload && action.sourceFrame.isMainFrame &&
            url.scheme == "blob" && url.absoluteString.hasPrefix("blob:splatshaper://studio/") {
            decisionHandler(exporter.isBusy ? .cancel : .download)
        } else {
            decisionHandler(url == StudioResources.start ? .allow : .cancel)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        exporter.begin(download)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        self.webView(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard webView === web, (error as? URLError)?.code != .cancelled else { return }
        pendingError = "Le chargement local de l’éditeur a échoué. Vos créations enregistrées restent dans la galerie."
        resume()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard webView === web else { return }
        pendingError = "L’iPad a arrêté la vue 3D. Rouvrez votre dernière sauvegarde dans la galerie. Les gestes non enregistrés peuvent être perdus."
        resume()
    }

    // Let the editor validate projects, mesh files and scans, including documents
    // whose file provider does not know their type. Older systems use WebKit’s picker.
    @available(iOS 18.4, *)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        guard frame.isMainFrame, picker == nil, presentedViewController == nil,
              !exporter.isBusy else { completionHandler(nil); return }
        finishOpen = completionHandler
        show(UIDocumentPickerViewController(forOpeningContentTypes: [.data], asCopy: true))
    }

    private func saveCopy(_ file: URL) {
        guard picker == nil, presentedViewController == nil else { finishExport("failed"); return }
        show(UIDocumentPickerViewController(forExporting: [file], asCopy: true))
    }

    private func show(_ panel: UIDocumentPickerViewController) {
        panel.delegate = self
        panel.presentationController?.delegate = self
        picker = panel
        present(panel, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        if controller === picker { finishPicker(urls.isEmpty ? nil : urls) }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        if controller === picker { finishPicker(nil) }
    }

    func presentationControllerDidDismiss(_ controller: UIPresentationController) {
        if controller.presentedViewController === picker { finishPicker(nil) }
        resume()
    }

    private func finishPicker(_ urls: [URL]?) {
        picker = nil
        if let completion = finishOpen {
            finishOpen = nil
            completion(urls)
        } else {
            finishExport(urls == nil ? "cancelled" : "saved")
        }
    }

    private func finishExport(_ status: String) {
        exporter.cleanUp()
        web?.evaluateJavaScript("window.dispatchEvent(new Event('studio-export-\(status)'))")
    }
}
