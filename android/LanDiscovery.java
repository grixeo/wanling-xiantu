package cn.wanling.xiantu;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

final class LanDiscovery {
    private static final int PORT = 8770;
    private static final String REPLY = "XIANTU_LAN_V1 ";

    static final class Choice {
        final String title;
        final String url;

        Choice(String title, String url) {
            this.title = title;
            this.url = url;
        }
    }

    static List<Choice> search() {
        List<Choice> choices = new ArrayList<>();
        try {
            for (String origin : findHosts(PORT)) {
                try {
                    JSONArray rooms = roomsAt(origin);
                    for (int i = 0; i < rooms.length(); i++) {
                        JSONObject room = rooms.getJSONObject(i);
                        String code = room.getString("code");
                        if (!code.matches("[0-9A-F]{6}")) continue;
                        choices.add(new Choice("房间 " + code + " · " + room.getInt("seats") + "/" +
                            room.getInt("limit") + " 人", origin + "/?lan=" + code));
                    }
                    String menu = rooms.length() == 0 ? "暂无可加入房间 · 联机菜单" : "联机菜单";
                    choices.add(new Choice(menu + " · " + origin.substring(7), origin + "/?lan="));
                } catch (IOException | org.json.JSONException ignored) {
                    // This computer stopped serving rooms while discovery was running.
                }
            }
        } catch (IOException ignored) {
            // The dialog can retry once the device joins Wi-Fi.
        }
        return choices;
    }

    static Set<String> findHosts(int discoveryPort) throws IOException {
        Set<InetAddress> broadcasts = new LinkedHashSet<>();
        broadcasts.add(InetAddress.getByName("255.255.255.255"));
        Enumeration<NetworkInterface> networks = NetworkInterface.getNetworkInterfaces();
        if (networks != null) {
            while (networks.hasMoreElements()) {
                for (InterfaceAddress link : networks.nextElement().getInterfaceAddresses()) {
                    if (link.getBroadcast() != null && link.getAddress().isSiteLocalAddress()) {
                        broadcasts.add(link.getBroadcast());
                    }
                }
            }
        }
        Set<String> hosts = new LinkedHashSet<>();
        byte[] query = "XIANTU_DISCOVER_V1".getBytes(StandardCharsets.US_ASCII);
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            for (InetAddress broadcast : broadcasts) {
                try {
                    socket.send(new DatagramPacket(query, query.length, broadcast, discoveryPort));
                } catch (IOException ignored) {
                    // A VPN or disconnected interface can reject its own broadcast.
                }
            }
            long end = System.nanoTime() + 1_400_000_000L;
            byte[] buffer = new byte[64];
            while (System.nanoTime() < end && hosts.size() < 8) {
                socket.setSoTimeout((int) Math.max(1, (end - System.nanoTime()) / 1_000_000));
                DatagramPacket packet = new DatagramPacket(buffer, buffer.length);
                try {
                    socket.receive(packet);
                } catch (SocketTimeoutException done) {
                    break;
                }
                InetAddress sender = packet.getAddress();
                if (!(sender instanceof Inet4Address) || !sender.isSiteLocalAddress() ||
                        packet.getPort() != discoveryPort) continue;
                String reply = new String(buffer, 0, packet.getLength(), StandardCharsets.US_ASCII);
                if (!reply.matches(REPLY + "[1-9][0-9]{0,4}")) continue;
                int port = Integer.parseInt(reply.substring(REPLY.length()));
                if (port <= 65535) hosts.add("http://" + sender.getHostAddress() + ":" + port);
            }
        }
        return hosts;
    }

    private static JSONArray roomsAt(String origin) throws IOException, org.json.JSONException {
        HttpURLConnection request = (HttpURLConnection) new URL(origin + "/lan/rooms").openConnection();
        try {
            request.setConnectTimeout(700);
            request.setReadTimeout(700);
            request.setInstanceFollowRedirects(false);
            if (request.getResponseCode() != 200) throw new IOException("Room list unavailable");
            try (InputStream input = request.getInputStream()) {
                ByteArrayOutputStream data = new ByteArrayOutputStream();
                byte[] buffer = new byte[4096];
                for (int size; (size = input.read(buffer)) != -1;) {
                    if (data.size() + size > 16384) throw new IOException("Room list too large");
                    data.write(buffer, 0, size);
                }
                return new JSONObject(new String(data.toByteArray(), StandardCharsets.UTF_8)).getJSONArray("rooms");
            }
        } finally {
            request.disconnect();
        }
    }
}
