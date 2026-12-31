import Foundation
import WebKit

/// A stable origin keeps IndexedDB and preferences across launches and app updates.
/// Only the bundled editor is served. There is no listener on the local network.
@MainActor
final class StudioResources: NSObject, WKURLSchemeHandler {
    static let scheme = "splatshaper"
    static let start = URL(string: "splatshaper://studio/index.html")!

    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "png": "image/png", "svg": "image/svg+xml",
        "webp": "image/webp", "woff2": "font/woff2",
        "obj": "application/octet-stream", "stl": "application/octet-stream",
        "ply": "application/octet-stream", "splat": "application/octet-stream"
    ]
    private static let policy = [
        "default-src 'none'", "script-src 'self'", "worker-src 'self'",
        "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' blob: data:",
        "connect-src 'self' blob:", "media-src blob:", "base-uri 'none'", "form-action 'none'"
    ].joined(separator: "; ")

    private let files: [String: URL]

    init(root: URL) throws {
        let index = root.appendingPathComponent("index.html")
        let directory = root.appendingPathComponent("assets", isDirectory: true)
        let assets = try FileManager.default.contentsOfDirectory(
            at: directory, includingPropertiesForKeys: [.isRegularFileKey, .isSymbolicLinkKey],
            options: .skipsHiddenFiles
        )
        var paths = ["/index.html": index]
        guard FileManager.default.isReadableFile(atPath: index.path) else {
            throw CocoaError(.fileNoSuchFile)
        }
        for file in assets where Self.types[file.pathExtension] != nil {
            let values = try file.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
            guard values.isRegularFile == true, values.isSymbolicLink != true else { continue }
            paths["/assets/" + file.lastPathComponent] = file
        }
        self.files = paths
    }

    func resource(for url: URL) -> URL? {
        guard url.scheme == Self.scheme, url.host == Self.start.host,
              url.user == nil, url.password == nil, url.port == nil else { return nil }
        return files[url.path]
    }

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, task.request.httpMethod == "GET",
              let file = resource(for: url), let type = Self.types[file.pathExtension] else {
            task.didFailWithError(URLError(.resourceUnavailable))
            return
        }
        do {
            let data = try Data(contentsOf: file, options: .mappedIfSafe)
            let headers = [
                "Content-Type": type, "Content-Length": String(data.count),
                "Content-Security-Policy": Self.policy, "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff"
            ]
            guard let response = HTTPURLResponse(url: url, statusCode: 200,
                                                 httpVersion: "HTTP/1.1", headerFields: headers) else {
                task.didFailWithError(URLError(.badServerResponse))
                return
            }
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } catch {
            task.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        // Responses complete synchronously on the main actor, with no pending work.
    }
}
