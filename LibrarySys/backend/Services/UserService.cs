using LibrarySys.BackEnd.DTOs;
using LibrarySys.BackEnd.Models;
using LibrarySys.BackEnd.Repositories;
using System;
using System.Collections.Generic;
using System.Linq;

namespace LibrarySys.BackEnd.Services
{
    public class UserService
    {
        private readonly UserRepository _repo;

        public UserService(UserRepository repo)
        {
            _repo = repo;
        }

        private UserDto ToDto(User user) =>
            user == null ? null : new UserDto
            {
                Id = user.Id,
                Username = user.Username,
                Password = user.Password,
                FullName = user.FullName,
                Role = user.Role,
                IsActive = user.IsActive,
                IsLoggedIn = user.IsLoggedIn
            };

        private User ToModel(UserDto dto) =>
            dto == null ? null : new User
            {
                Id = dto.Id,
                Username = dto.Username,
                Password = dto.Password,
                FullName = dto.FullName,
                Role = dto.Role,
                IsActive = dto.IsActive,
                IsLoggedIn = dto.IsLoggedIn
            };

        public IEnumerable<UserDto> GetAll()
        {
            var users = _repo.GetAll();
            return users.Select(ToDto);
        }

        public UserDto GetById(int id)
        {
            var user = _repo.GetById(id);
            return ToDto(user);
        }

        public IEnumerable<UserDto> Search(string username, string role, bool? isActive)
        {
            var users = _repo.Search(username, role, isActive);
            return users.Select(ToDto);
        }

        public UserDto Register(UserDto dto)
        {
            var model = ToModel(dto);
            var saved = _repo.Insert(model);
            return ToDto(saved);
        }

        public UserDto RegisterBorrower(string username, string fullName, string password)
        {
            var newUser = new User
            {
                Username = username,
                FullName = fullName,
                Password = password,
                Role = "Borrower",
                IsActive = true,
                IsLoggedIn = false
            };

            var saved = _repo.Insert(newUser);
            return ToDto(saved);
        }

        public UserDto Update(UserDto dto)
        {
            var model = ToModel(dto);
            var updated = _repo.Update(model);
            return ToDto(updated);
        }

        public UserDto UpdateFullName(string username, string newFullName)
        {
            var updatedUser = _repo.UpdateFullName(username, newFullName);
            if (updatedUser == null) return null;

            return new UserDto
            {
                Id = updatedUser.Id,
                Username = updatedUser.Username,
                FullName = updatedUser.FullName,
                Role = updatedUser.Role,
                IsActive = updatedUser.IsActive
            };
        }

        public bool Delete(int id) => _repo.Delete(id);

        public (bool Success, string Message, int StatusCode) DeleteUser(int id, string currentUsername)
        {
            var user = _repo.GetById(id);
            if (user == null)
                return (false, "User not found.", 404);

            if (!string.IsNullOrWhiteSpace(currentUsername) &&
                !string.IsNullOrWhiteSpace(user.Username) &&
                user.Username.Trim().Equals(currentUsername.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                return (false, "You cannot delete your own account.", 400);
            }

            if (_repo.HasActiveLoans(id))
                return (false, "Cannot delete user because they still have active book loans.", 400);

            var deleted = _repo.Delete(id);
            if (!deleted)
                return (false, "Failed to delete user account.", 500);

            return (true, "User deleted successfully.", 204);
        }
    }
}