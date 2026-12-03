import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import type { ProtoGrpcType } from "./generated/socket";
import type { SocketHandlers } from "./generated/socket/Socket";
import { getIO } from "./socket/socket";

const PROTO_PATH = path.join(import.meta.dirname, "../../proto/socket.proto");

const def = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});
const proto = grpc.loadPackageDefinition(def) as unknown as ProtoGrpcType;

const handlers: SocketHandlers = {
  Emit(call, callback) {
    const { to, data } = call.request;
    try {
      console.log("YAYAYY")
      getIO().to(to).emit(JSON.parse(data));
      callback(null, {});
    } catch {
      callback({ code: grpc.status.INVALID_ARGUMENT, message: "bad json" });
    }
  },
};

const server = new grpc.Server();
server.addService(proto.socket.Socket.service, handlers);

server.bindAsync(
  "127.0.0.1:50051",
  grpc.ServerCredentials.createInsecure(),
  (err) => {
    if (err) throw err;
    console.log("gRPC listening on 127.0.0.1:50051");
  }
);