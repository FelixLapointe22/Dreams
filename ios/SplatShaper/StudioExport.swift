import Foundation
import WebKit

/// WebKit streams the blob to disk. A 500,000-point scan does not have to
/// pass through a second base64 string or a JavaScript message handler.
@MainActor
final class StudioExport: NSObject, WKDownloadDelegate {
    private var download: WKDownload?
    private var directory: URL?
    private var file: URL?
    var isBusy: Bool { download != nil || directory != nil }
    var onReady: ((URL) -> Void)?
    var onFailure: (() -> Void)?

    func begin(_ job: WKDownload) {
        guard !isBusy else {
            job.cancel { _ in }
            return
        }
        download = job
        job.delegate = self
    }

    static func safeName(_ suggested: String) -> String? {
        let parts = suggested as NSString
        let ext = parts.pathExtension.lowercased()
        guard ["json", "ply", "splat"].contains(ext) else { return nil }
        let invalid = CharacterSet(charactersIn: "/\\:").union(.controlCharacters)
        var name = parts.deletingPathExtension.components(separatedBy: invalid).joined(separator: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines.union(CharacterSet(charactersIn: ".")))
        while name.utf8.count > 220 { name.removeLast() }
        return (name.isEmpty ? "SplatShaper" : name) + "." + ext
    }

    func download(_ job: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        guard job === download, let name = Self.safeName(suggestedFilename) else {
            completionHandler(nil)
            if job === download { fail() }
            return
        }
        let target = FileManager.default.temporaryDirectory
            .appendingPathComponent("SplatShaper-" + UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: target, withIntermediateDirectories: false)
            directory = target
            file = target.appendingPathComponent(name, isDirectory: false)
            completionHandler(file)
        } catch {
            completionHandler(nil)
            if job === download { fail() }
        }
    }

    func downloadDidFinish(_ job: WKDownload) {
        guard job === download else { return }
        download = nil
        guard let file else { fail(); return }
        onReady?(file)
    }

    func download(_ job: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if job === download { fail() }
    }

    private func fail() {
        cleanUp()
        onFailure?()
    }

    func cleanUp() {
        download = nil
        if let directory { try? FileManager.default.removeItem(at: directory) }
        directory = nil
        file = nil
    }
}
