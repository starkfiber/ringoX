import Foundation

@main
struct TagBenchmark {
    static func main() throws {
        let queries = ["common", "research", "café", "none"]
        for workload in ["shared", "unique"] {
            for size in [100, 1_000, 10_000] {
                measure(size: size, workload: workload, queries: queries)
            }
        }
    }

    private static func measure(size: Int, workload: String, queries: [String]) {
        let items = (0..<size).map { i in
            var tags = i % 2 == 0 ? ["common", "cafe\u{301}"] : ["rare", "research"]
            if workload == "unique" { tags.append("individual-\(i)") }
            return WorkspaceItem(title: "Note \(i)", note: "", category: "Lab", tags: tags)
        }
        let indexStart = DispatchTime.now().uptimeNanoseconds
        let index = RF2TagIndex(items: items)
        let indexTime = DispatchTime.now().uptimeNanoseconds - indexStart
        for query in queries {
            let swift = items.filter { $0.tags?.contains(query) == true }.map(\.id)
            let rf2 = WorkspaceCodec.filtered(items, query: "", favorites: false, tag: query, tagIndex: index).map(\.id)
            precondition(swift == rf2, "Tag result mismatch")
        }

        var swiftTimes: [Double] = []
        var rf2Times: [Double] = []
        var checksum = 0
        for trial in 0..<9 {
            for engine in (trial.isMultiple(of: 2) ? ["swift", "rf2"] : ["rf2", "swift"]) {
                let start = DispatchTime.now().uptimeNanoseconds
                for _ in 0..<20 {
                    for query in queries {
                        if engine == "rf2" {
                            checksum += WorkspaceCodec.filtered(items, query: "", favorites: false, tag: query, tagIndex: index).count
                        } else {
                            checksum += items.filter { $0.tags?.contains(query) == true }.count
                        }
                    }
                }
                let msPerQuery = Double(DispatchTime.now().uptimeNanoseconds - start) / 80_000_000
                if engine == "rf2" { rf2Times.append(msPerQuery) } else { swiftTimes.append(msPerQuery) }
            }
        }
        print("workload=\(workload) notes=\(size) index_ms=\(Double(indexTime)/1e6) swift_ms=\(swiftTimes.sorted()[4]) rf2_ms=\(rf2Times.sorted()[4]) checksum=\(checksum)")
    }
}
