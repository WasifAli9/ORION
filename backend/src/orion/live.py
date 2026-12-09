"""In-memory links between the customer socket and the operators who are connected."""


class LiveHub:
    def __init__(self):
        self.customers: dict[str, object] = {}
        self.operators: set = set()

    def attach_customer(self, conversation_id: str, socket) -> None:
        self.customers[conversation_id] = socket

    def detach_customer(self, conversation_id: str, socket) -> None:
        if self.customers.get(conversation_id) is socket:
            self.customers.pop(conversation_id, None)

    async def push_customer(self, conversation_id: str, payload: dict) -> None:
        socket = self.customers.get(conversation_id)
        if socket is None:
            return
        try:
            await socket.send_json(payload)
        except Exception:
            self.detach_customer(conversation_id, socket)

    async def push_operators(self, payload: dict) -> None:
        dead = []
        for socket in list(self.operators):
            try:
                await socket.send_json(payload)
            except Exception:
                dead.append(socket)
        for socket in dead:
            self.operators.discard(socket)
