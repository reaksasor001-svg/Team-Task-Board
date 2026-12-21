
const Task = require("../models/Task");
const Team = require("../models/Team");
const User = require("../models/User");

// CREATE TASK
exports.createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      status,
      priority,
      assignee,
      dueDate,
      team,
    } = req.body;

    if (!title || !team) {
      return res.status(400).json({
        message: "Task title and team are required",
      });
    }

    // Check whether the user belongs to the selected team
    const selectedTeam = await Team.findOne({
      _id: team,
      members: req.user.id,
    });

    if (!selectedTeam) {
      return res.status(403).json({
        message: "You are not a member of this team",
      });
    }

    // Check whether the assignee belongs to the same team
    if (assignee) {
      const isMember = selectedTeam.members.some(
        (member) => member.toString() === assignee
      );

      if (!isMember) {
        return res.status(400).json({
          message: "Assignee must be a member of this team",
        });
      }
    }

    const task = await Task.create({
      title,
      description,
      status,
      priority,
      assignee: assignee || null,
      dueDate: dueDate || null,
      team,
      createdBy: req.user.id,
    });

    res.status(201).json({
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET ALL TASKS
exports.getTasks = async (req, res) => {
  try {
    // Admin can see all tasks
    // Members can see tasks in their teams or assigned to them
    let filter = {};

    if (req.user.role !== "admin") {
      const userTeams = await Team.find({
        members: req.user.id,
      }).select("_id");

      const teamIds = userTeams.map((team) => team._id);

      filter = {
        $or: [
          { team: { $in: teamIds } },
          { assignee: req.user.id },
        ],
      };
    }

    const tasks = await Task.find(filter)
      .populate("assignee", "name email")
      .populate("createdBy", "name email")
      .populate("team", "name description")
      .sort({ createdAt: -1 });

    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET ONE TASK
exports.getTask = async (req, res) => {
  try {
    const filter =
      req.user.role === "admin"
        ? { _id: req.params.id }
        : {
            _id: req.params.id,
            $or: [
              {
                team: {
                  $in: await Team.find({
                    members: req.user.id,
                  }).distinct("_id"),
                },
              },
              { assignee: req.user.id },
            ],
          };

    const task = await Task.findOne(filter)
      .populate("assignee", "name email")
      .populate("createdBy", "name email")
      .populate("team", "name description");

    if (!task) {
      return res.status(404).json({
        message: "Task not found or access denied",
      });
    }

    res.status(200).json(task);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// UPDATE TASK
exports.updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    // Check access
    if (req.user.role !== "admin") {
      const isTeamMember = await Team.exists({
        _id: task.team,
        members: req.user.id,
      });

      if (!isTeamMember) {
        return res.status(403).json({
          message: "Access denied",
        });
      }
    }

    const allowedFields = [
      "title",
      "description",
      "status",
      "priority",
      "assignee",
      "dueDate",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Validate new assignee belongs to the task's team
    const nextAssignee =
      updates.assignee !== undefined ? updates.assignee : task.assignee;

    if (nextAssignee) {
      const isMember = await Team.exists({
        _id: task.team,
        members: nextAssignee,
      });

      if (!isMember) {
        return res.status(400).json({
          message: "Assignee must be a member of this team",
        });
      }
    }

    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    )
      .populate("assignee", "name email")
      .populate("createdBy", "name email")
      .populate("team", "name description");

    res.status(200).json({
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// DELETE TASK
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    // Admin can delete any task
    // Team members can delete tasks in their teams
    if (req.user.role !== "admin") {
      const isTeamMember = await Team.exists({
        _id: task.team,
        members: req.user.id,
      });

      if (!isTeamMember) {
        return res.status(403).json({
          message: "Access denied",
        });
      }
    }

    await Task.findByIdAndDelete(req.params.id);

    res.status(200).json({
      message: "Task deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
