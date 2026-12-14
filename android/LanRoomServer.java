package cn.wanling.xiantu;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

final class LanRoomServer implements AutoCloseable {
    interface Assets { InputStream open(String name) throws IOException; }
    interface Rooms { JSONObject request(JSONObject request) throws Exception; }

    private static final byte[] DISCOVER = "XIANTU_DISCOVER_V1".getBytes(StandardCharsets.US_ASCII);
    private final ServerSocket listener;
    private final DatagramSocket beacon;
    private final Assets assets;
    private final Rooms rooms;
    private final ThreadPoolExecutor clients = new ThreadPoolExecutor(6, 6, 0, TimeUnit.SECONDS,
        new ArrayBlockingQueue<>(24));

    LanRoomServer(Assets assets, Rooms rooms) throws IOException {
        this.assets = assets;
        this.rooms = rooms;
        listener = new ServerSocket(0, 24, InetAddress.getByName("0.0.0.0"));
        DatagramSocket discovery;
        try { discovery = new DatagramSocket(8770, InetAddress.getByName("0.0.0.0")); }
        catch (IOException unavailable) { discovery = null; }
        beacon = discovery;
        new Thread(this::accept, "xiantu-http").start();
        if (beacon != null) new Thread(this::announce, "xiantu-beacon").start();
    }

    int port() { return listener.getLocalPort(); }

    private void accept() {
        while (!listener.isClosed()) {
            try {
                Socket socket = listener.accept();
                InetAddress peer = socket.getInetAddress();
                if (!peer.isLoopbackAddress() && !peer.isSiteLocalAddress()) {
                    socket.close();
                    continue;
                }
                try { clients.execute(() -> serve(socket)); }
                catch (RejectedExecutionException busy) { socket.close(); }
            } catch (IOException closed) {
                return;
            }
        }
    }

    private void announce() {
        byte[] answer = ("XIANTU_LAN_V1 " + port()).getBytes(StandardCharsets.US_ASCII);
        byte[] buffer = new byte[DISCOVER.length + 1];
        while (!beacon.isClosed()) {
            try {
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                beacon.receive(packet);
                if (packet.getAddress().isSiteLocalAddress() && packet.getLength() == DISCOVER.length &&
                        Arrays.equals(DISCOVER, Arrays.copyOf(buffer, packet.getLength()))) {
                    beacon.send(new DatagramPacket(answer, answer.length, packet.getAddress(), packet.getPort()));
                }
            } catch (IOException closed) {
                if (beacon.isClosed()) return;
            }
        }
    }

    private void serve(Socket socket) {
        try (Socket client = socket) {
            client.setSoTimeout(3000);
            BufferedInputStream input = new BufferedInputStream(client.getInputStream());
            OutputStream output = client.getOutputStream();
            String[] request = line(input, 2048).split(" ");
            if (request.length != 3 || !request[2].matches("HTTP/1\\.[01]")) return;
            String method = request[0];
            if (!method.equals("GET") && !method.equals("HEAD") && !method.equals("POST")) {
                respond(output, 405, "不支持此操作。");
                return;
            }
            Map<String, String> headers = new HashMap<>();
            int remaining = 8192;
            while (true) {
                String line = line(input, remaining);
                if (line.isEmpty()) break;
                remaining -= line.length() + 2;
                int colon = line.indexOf(':');
                if (colon < 1) return;
                String name = line.substring(0, colon).toLowerCase(java.util.Locale.ROOT);
                if (headers.putIfAbsent(name, line.substring(colon + 1).trim()) != null &&
                        (name.equals("host") || name.equals("content-length") || name.equals("origin"))) return;
            }
            String authority = client.getLocalAddress().getHostAddress() + ":" + port();
            if (!authority.equals(headers.get("host")) ||
                    (headers.containsKey("origin") && !("http://" + authority).equals(headers.get("origin")))) {
                respond(output, 403, "请从房主提供的局域网地址访问。");
                return;
            }
            URI uri = URI.create(request[1]);
            String pathname = uri.getPath();
            if (pathname == null || !pathname.startsWith("/") || uri.isAbsolute() || uri.getAuthority() != null) return;
            if (pathname.startsWith("/lan/") || pathname.startsWith("/net/")) {
                JSONObject exchange = new JSONObject();
                int length = Integer.parseInt(headers.getOrDefault("content-length", "0"));
                if (headers.containsKey("transfer-encoding") || length < 0 || length > 4096) {
                    respond(output, 413, "请求内容太大。");
                    return;
                }
                byte[] data = new byte[length];
                new java.io.DataInputStream(input).readFully(data);
                exchange.put("mode", pathname.startsWith("/lan/") ? "lan" : "net");
                exchange.put("method", method);
                exchange.put("pathname", pathname);
                exchange.put("authorization", headers.get("authorization"));
                exchange.put("contentType", headers.get("content-type"));
                exchange.put("origin", headers.get("origin"));
                exchange.put("body", new String(data, StandardCharsets.UTF_8));
                String query = uri.getRawQuery();
                if (query != null && query.matches("version=[0-9]+")) exchange.put("version", query.substring(8));
                if (pathname.equals("/lan/info") || pathname.equals("/lan/create")) exchange.put("addresses", addresses());
                JSONObject response;
                try { response = rooms.request(exchange); }
                catch (Exception unavailable) {
                    respond(output, 503, "手机房主暂时无法响应。");
                    return;
                }
                int status = response.getInt("status");
                write(output, status, "application/json; charset=utf-8",
                    status == 204 ? "" : response.getJSONObject("body").toString());
            } else {
                if (method.equals("POST")) {
                    respond(output, 405, "不支持此操作。");
                    return;
                }
                serveAsset(output, pathname, method.equals("HEAD"));
            }
        } catch (Exception invalidOrClosed) {
            // Invalid requests and closed connections have no effect on room state.
        }
    }

    private org.json.JSONArray addresses() throws IOException {
        org.json.JSONArray addresses = new org.json.JSONArray();
        Enumeration<NetworkInterface> networks = NetworkInterface.getNetworkInterfaces();
        if (networks == null) return addresses;
        while (networks.hasMoreElements()) {
            NetworkInterface iface = networks.nextElement();
            if (!iface.isUp() || iface.isLoopback() || iface.isPointToPoint()) continue;
            Enumeration<InetAddress> ips = iface.getInetAddresses();
            while (ips.hasMoreElements()) {
                InetAddress ip = ips.nextElement();
                if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) {
                    addresses.put("http://" + ip.getHostAddress() + ":" + port() + "/");
                }
            }
        }
        return addresses;
    }

    private void serveAsset(OutputStream output, String pathname, boolean head) throws Exception {
        String file = pathname.equals("/") ? "hosted.html" : pathname.substring(1);
        if (file.contains("..") || !file.matches("(?:assets/[A-Za-z0-9_./-]+\\.(?:png|webp|jpg)|[A-Za-z0-9_-]+\\.(?:js|css|png)|hosted\\.html)")) {
            respond(output, 404, "页面不存在。");
            return;
        }
        String extension = file.substring(file.lastIndexOf('.') + 1);
        String mime;
        switch (extension) {
            case "html": mime = "text/html; charset=utf-8"; break;
            case "js": mime = "text/javascript; charset=utf-8"; break;
            case "css": mime = "text/css; charset=utf-8"; break;
            case "jpg": mime = "image/jpeg"; break;
            default: mime = "image/" + extension;
        }
        InputStream asset;
        try { asset = assets.open(file); }
        catch (IOException missing) {
            respond(output, 404, "页面不存在。");
            return;
        }
        try (InputStream content = asset) {
            header(output, 200, mime, -1);
            if (!head) {
                byte[] buffer = new byte[16384];
                for (int count; (count = content.read(buffer)) != -1;) output.write(buffer, 0, count);
            }
        }
    }

    private static String line(InputStream input, int limit) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        while (bytes.size() < limit) {
            int value = input.read();
            if (value == -1) throw new IOException("Incomplete request");
            if (value == '\r') {
                if (input.read() != '\n') throw new IOException("Invalid line ending");
                return bytes.toString("ISO-8859-1");
            }
            bytes.write(value);
        }
        throw new IOException("Request header too long");
    }

    private static void respond(OutputStream output, int status, String message) throws Exception {
        write(output, status, "application/json; charset=utf-8", new JSONObject().put("message", message).toString());
    }

    private static void write(OutputStream output, int status, String mime, String body) throws IOException {
        byte[] data = body.getBytes(StandardCharsets.UTF_8);
        header(output, status, mime, data.length);
        output.write(data);
    }

    private static void header(OutputStream output, int status, String mime, int length) throws IOException {
        String response = "HTTP/1.1 " + status + " \r\nConnection: close\r\nContent-Type: " + mime +
            "\r\nCache-Control: no-store\r\n" + (length >= 0 && status != 204 ? "Content-Length: " + length + "\r\n" : "") + "\r\n";
        output.write(response.getBytes(StandardCharsets.US_ASCII));
    }

    @Override public void close() {
        try { listener.close(); }
        catch (IOException ignored) {}
        if (beacon != null) beacon.close();
        clients.shutdown();
    }
}
