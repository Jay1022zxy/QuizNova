import Capacitor
import UIKit

final class BankFilesViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(BankFilesPlugin())
    }
}

@objc(BankFilesPlugin)
final class BankFilesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "BankFilesPlugin"
    let jsName = "BankFiles"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise)]

    @objc func share(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let data = call.getString("data") else {
            call.reject("Missing export file")
            return
        }

        let files = FileManager.default
        let directory = files.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let file = directory.appendingPathComponent(name)
        do {
            try files.createDirectory(at: directory, withIntermediateDirectories: true)
            try data.write(to: file, atomically: true, encoding: .utf8)
        } catch {
            try? files.removeItem(at: directory)
            call.reject("Could not write export file", nil, error)
            return
        }

        DispatchQueue.main.async {
            guard let presenter = self.bridge?.viewController else {
                try? files.removeItem(at: directory)
                call.reject("Could not open share sheet")
                return
            }

            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = presenter.view
                popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            sheet.completionWithItemsHandler = { _, completed, _, error in
                try? files.removeItem(at: directory)
                if let error {
                    call.reject("Could not export file", nil, error)
                } else {
                    call.resolve(["completed": completed])
                }
            }
            presenter.present(sheet, animated: true)
        }
    }
}
