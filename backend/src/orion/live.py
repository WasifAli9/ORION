"""In-memory links between the customer socket and the operators who are connected."""


class LiveHub:
    def __init__(self):
        self.customers: dict[str, object] = {}
        self.operators: set = set()
        self.processing: set[str] = set()

    def attach_customer(self, conversation_id: str, socket) -> None:
        self.customers[conversation_id] = socket

    def detach_customer(self, conversation_id: str, socket) -> None:
        if self.customers.get(conversation_id) is socket:
            self.customers.pop(conversation_id, None)
        self.processing.discard(conversation_id)

    def set_processing(self, conversation_id: str, active: bool) -> None:
        if active:
            self.processing.add(conversation_id)
        else:
            self.processing.discard(conversation_id)

    def is_processing(self, conversation_id: str) -> bool:
        return conversation_id in self.processing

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
