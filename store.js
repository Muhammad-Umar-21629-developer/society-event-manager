// Data layer: the only file that reads or writes data.
// To use a real database later, change the functions in this file.
const Store = (() => {
  const KEY = "sem-events";
  let events = [];
  try { events = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(events)); } catch (e) {}
  }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const find = id => events.find(e => e.id === id);

  return {
    all: () => [...events].sort((a, b) => a.date.localeCompare(b.date)),
    find,

    // Adds a new event, or updates it when an id is given
    saveEvent(data, id) {
      if (id) {
        const event = find(id);
        if (data.capacity < event.students.length) {
          throw new Error("Seats cannot be less than registered students.");
        }
        Object.assign(event, data);
      } else {
        events.push({ id: newId(), students: [], ...data });
      }
      save();
    },

    removeEvent(id) {
      events = events.filter(e => e.id !== id);
      save();
    },

    register(id, student) {
      const event = find(id);
      if (event.students.length >= event.capacity) throw new Error("This event is full.");
      const roll = student.roll.toLowerCase();
      if (event.students.some(s => s.roll.toLowerCase() === roll)) {
        throw new Error("This roll number is already registered.");
      }
      event.students.push(student);
      save();
    },

    unregister(id, roll) {
      const event = find(id);
      event.students = event.students.filter(s => s.roll !== roll);
      save();
    }
  };
})();
